from typing import Optional

from fastapi import APIRouter, Depends, Header, HTTPException, Query, status
from sqlalchemy.orm import Session

from app.auth import get_optional_user
from app.database import get_db
from app.models import SummaryRecord, User
from app.routers.summarize import _serialize_record
from app.schemas import HistoryListResponse, SummaryResponse

router = APIRouter(prefix="/api/history", tags=["History"])


def _scope_query(db: Session, user: Optional[User], client_id: Optional[str]):
    if user:
        return db.query(SummaryRecord).filter(SummaryRecord.user_id == user.id)
    clean_client = (client_id or "").strip()[:64]
    if clean_client:
        return db.query(SummaryRecord).filter(
            SummaryRecord.user_id.is_(None),
            SummaryRecord.client_id == clean_client,
        )
    return None


@router.get("", response_model=HistoryListResponse)
def list_history(
    limit: int = Query(default=30, ge=1, le=100),
    offset: int = Query(default=0, ge=0),
    x_client_id: Optional[str] = Header(default=None),
    user: Optional[User] = Depends(get_optional_user),
    db: Session = Depends(get_db),
):
    query = _scope_query(db, user, x_client_id)
    if query is None:
        return HistoryListResponse(items=[], total=0)
    total = query.count()
    records = query.order_by(SummaryRecord.created_at.desc()).offset(offset).limit(limit).all()
    return HistoryListResponse(items=[_serialize_record(r) for r in records], total=total)


@router.get("/{summary_id}", response_model=SummaryResponse)
def get_history_item(
    summary_id: str,
    x_client_id: Optional[str] = Header(default=None),
    user: Optional[User] = Depends(get_optional_user),
    db: Session = Depends(get_db),
):
    query = _scope_query(db, user, x_client_id)
    if query is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Summary not found.")
    record = query.filter(SummaryRecord.id == summary_id).first()
    if not record:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Summary not found.")
    return _serialize_record(record)


@router.delete("/{summary_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_history_item(
    summary_id: str,
    x_client_id: Optional[str] = Header(default=None),
    user: Optional[User] = Depends(get_optional_user),
    db: Session = Depends(get_db),
):
    query = _scope_query(db, user, x_client_id)
    if query is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Summary not found.")
    record = query.filter(SummaryRecord.id == summary_id).first()
    if not record:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Summary not found.")
    db.delete(record)
    db.commit()


@router.delete("", status_code=status.HTTP_204_NO_CONTENT)
def clear_history(
    x_client_id: Optional[str] = Header(default=None),
    user: Optional[User] = Depends(get_optional_user),
    db: Session = Depends(get_db),
):
    query = _scope_query(db, user, x_client_id)
    if query is None:
        return
    query.delete(synchronize_session=False)
    db.commit()
