import csv
import io
import re
from contextlib import asynccontextmanager
from datetime import datetime, timezone
from typing import Annotated

from fastapi import Depends, FastAPI, File, HTTPException, Query, Request, UploadFile, status
from fastapi.middleware.cors import CORSMiddleware
from pymongo import ASCENDING, AsyncMongoClient, UpdateOne
from pydantic import ValidationError

from app.auth import authenticate, create_access_token, require_role
from app.config import settings
from app.models import CheckInRequest, LoginRequest, ParticipantImport, TokenResponse


@asynccontextmanager
async def lifespan(app: FastAPI):
    client = AsyncMongoClient(settings.mongodb_url, maxPoolSize=100, minPoolSize=5)
    app.state.mongo_client = client
    app.state.db = client[settings.database_name]
    await app.state.db.participants.create_index([("uid", ASCENDING)], unique=True)
    await app.state.db.participants.create_index([("email", ASCENDING)])
    await app.state.db.participants.create_index([("category", ASCENDING), ("gender", ASCENDING)])
    yield
    await client.close()


app = FastAPI(title="Marathon Check-in API", version="1.0.0", lifespan=lifespan)
app.add_middleware(
    CORSMiddleware,
    allow_origins=[settings.frontend_origin],
    allow_credentials=True,
    allow_methods=["GET", "POST"],
    allow_headers=["Authorization", "Content-Type"],
)


def db_from(request: Request):
    return request.app.state.db


@app.get("/api/health")
async def health():
    return {"status": "ok"}


@app.post("/api/auth/login", response_model=TokenResponse)
async def login(body: LoginRequest):
    if not authenticate(body.username, body.password, body.role):
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Incorrect username or password.")
    return TokenResponse(
        access_token=create_access_token(body.username, body.role),
        role=body.role,
        username=body.username,
    )


@app.get("/api/dashboard/overview")
async def dashboard_overview(
    request: Request,
    user: Annotated[dict[str, str], Depends(require_role("admin"))],
):
    participants = db_from(request).participants
    total = await participants.count_documents({})
    checked_in = await participants.count_documents({"checked_in_at": {"$ne": None}})
    finished = await participants.count_documents({"finished_at": {"$ne": None}})

    grouped = await participants.aggregate(
        [
            {"$match": {"checked_in_at": {"$ne": None}}},
            {
                "$group": {
                    "_id": {"category": "$category", "gender": "$gender"},
                    "count": {"$sum": 1},
                }
            },
        ]
    ).to_list(length=20)
    categories = {key: {"total": 0, "Male": 0, "Female": 0, "Other": 0} for key in ("3M", "5KM", "10KM")}
    for row in grouped:
        category = row["_id"]["category"]
        gender = row["_id"]["gender"]
        if category in categories and gender in categories[category]:
            categories[category][gender] = row["count"]
            categories[category]["total"] += row["count"]
    return {
        "total_participants": total,
        "checked_in": checked_in,
        "finished": finished,
        "not_checked_in": max(total - checked_in, 0),
        "categories": categories,
        "updated_at": datetime.now(timezone.utc),
    }


@app.get("/api/participants")
async def list_participants(
    request: Request,
    user: Annotated[dict[str, str], Depends(require_role("admin"))],
    search: str = Query(default="", max_length=120),
    category: str = Query(default="", pattern="^(|3M|5KM|10KM)$"),
    limit: int = Query(default=50, ge=1, le=200),
    skip: int = Query(default=0, ge=0),
):
    query = {}
    if category:
        query["category"] = category
    if search:
        search_pattern = re.escape(search)
        query["$or"] = [
            {"uid": {"$regex": search_pattern, "$options": "i"}},
            {"email": {"$regex": search_pattern, "$options": "i"}},
            {"name": {"$regex": search_pattern, "$options": "i"}},
        ]
    cursor = db_from(request).participants.find(query, {"_id": 0}).sort("name", ASCENDING).skip(skip).limit(limit)
    items = await cursor.to_list(length=limit)
    return {"items": items, "total": await db_from(request).participants.count_documents(query)}


@app.get("/api/participants/{uid}")
async def get_participant(
    uid: str,
    request: Request,
    user: Annotated[dict[str, str], Depends(require_role("admin"))],
):
    participant = await db_from(request).participants.find_one({"uid": uid}, {"_id": 0})
    if participant is None:
        raise HTTPException(status_code=404, detail="Participant not found.")
    return participant


@app.post("/api/participants/import")
async def import_participants(
    request: Request,
    user: Annotated[dict[str, str], Depends(require_role("admin"))],
    file: UploadFile = File(...),
):
    if not file.filename or not file.filename.lower().endswith(".csv"):
        raise HTTPException(status_code=400, detail="Upload a .csv file.")
    content = await file.read()
    if len(content) > 10 * 1024 * 1024:
        raise HTTPException(status_code=413, detail="CSV must be 10 MB or smaller.")
    try:
        text = content.decode("utf-8-sig")
        reader = csv.DictReader(io.StringIO(text))
        required = {"uid", "email", "name", "category", "gender"}
        if not reader.fieldnames or not required.issubset({name.strip().lower() for name in reader.fieldnames}):
            raise ValueError("CSV headers must include uid, email, name, category, gender.")
        operations = []
        for row in reader:
            normalized = {str(key).strip().lower(): (value or "").strip() for key, value in row.items() if key}
            record = ParticipantImport(**{key: normalized.get(key, "") for key in required})
            data = record.model_dump()
            data["email"] = data["email"].lower()
            operations.append(
                UpdateOne(
                    {"uid": data["uid"]},
                    {"$set": {key: value for key, value in data.items() if key != "uid"}, "$setOnInsert": {"checked_in_at": None, "finished_at": None}},
                    upsert=True,
                )
            )
    except (UnicodeDecodeError, csv.Error, ValueError, ValidationError) as exc:
        raise HTTPException(status_code=400, detail=f"Invalid CSV: {exc}") from exc
    for offset in range(0, len(operations), 1000):
        await db_from(request).participants.bulk_write(operations[offset : offset + 1000], ordered=False)
    return {"message": "Participant list imported.", "processed": len(operations)}


@app.post("/api/checkins/{uid}")
async def scan_participant(
    uid: str,
    body: CheckInRequest,
    request: Request,
    user: Annotated[dict[str, str], Depends(require_role("volunteer"))],
):
    participants = db_from(request).participants
    participant = await participants.find_one({"uid": uid}, {"_id": 0})
    if participant is None:
        raise HTTPException(status_code=404, detail="No participant found for this UID.")
    if participant["email"].lower() != str(body.email).lower():
        raise HTTPException(status_code=403, detail="The email on this barcode does not match the participant.")

    now = datetime.now(timezone.utc)
    if body.stage == "checkin":
        result = await participants.update_one(
            {"uid": uid, "checked_in_at": None},
            {"$set": {"checked_in_at": now}},
        )
        if result.modified_count == 0:
            raise HTTPException(status_code=409, detail="Already checked in. This participant was scanned earlier.")
        stage_message = "Check-in complete. Participant is marked as arrived."
    else:
        result = await participants.update_one(
            {"uid": uid, "checked_in_at": {"$ne": None}, "finished_at": None},
            {"$set": {"finished_at": now}},
        )
        if result.modified_count == 0:
            latest = await participants.find_one({"uid": uid}, {"_id": 0})
            if latest["finished_at"] is not None:
                raise HTTPException(status_code=409, detail="Finish line already recorded for this participant.")
            raise HTTPException(status_code=409, detail="Participant must check in before the finish line can be recorded.")
        stage_message = "Finish line recorded. Great work!"
    updated = await participants.find_one({"uid": uid}, {"_id": 0})
    return {"message": stage_message, "participant": updated}
