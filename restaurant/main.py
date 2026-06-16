from fastapi import FastAPI, HTTPException, Depends
from fastapi.middleware.cors import CORSMiddleware
from sqlalchemy import create_engine, Column, Integer, String, Date, Time, ForeignKey
from sqlalchemy.orm import declarative_base, sessionmaker, Session, relationship
from pydantic import BaseModel
from datetime import date, time
from typing import List, Optional
import os

# 🔧 Database Setup — SQLite (ບໍ່ຕ້ອງຕິດຕັ້ງ MySQL)
DATABASE_URL = "sqlite:///./restaurant_booking.db"
engine = create_engine(DATABASE_URL, connect_args={"check_same_thread": False})
SessionLocal = sessionmaker(autocommit=False, autoflush=False, bind=engine)
Base = declarative_base()


# ─────────────────────────────────────────────
# 🗃️ SQLAlchemy Models
# ─────────────────────────────────────────────

class Table(Base):
    __tablename__ = "tables"
    id = Column(Integer, primary_key=True, index=True)
    table_number = Column(Integer, unique=True)
    capacity = Column(Integer)
    reservations = relationship("Reservation", back_populates="table")


class Reservation(Base):
    __tablename__ = "reservations"
    id = Column(Integer, primary_key=True, index=True)
    table_id = Column(Integer, ForeignKey("tables.id"))
    customer_name = Column(String(100))
    customer_phone = Column(String(20))
    reservation_date = Column(Date)
    reservation_time = Column(Time)
    number_of_guests = Column(Integer)
    status = Column(String(20), default="confirmed")
    table = relationship("Table", back_populates="reservations")


# ─────────────────────────────────────────────
# 📦 Pydantic Schemas
# ─────────────────────────────────────────────

class ReservationCreate(BaseModel):
    table_id: int
    customer_name: str
    customer_phone: str
    reservation_date: date
    reservation_time: time
    number_of_guests: int


class AvailableTable(BaseModel):
    id: int
    table_number: int
    capacity: int


class ReservationResponse(BaseModel):
    id: int
    table_id: int
    table_number: int
    customer_name: str
    customer_phone: str
    reservation_date: date
    reservation_time: time
    number_of_guests: int
    status: str

    model_config = {"from_attributes": True}  # Pydantic V2


class ReservationUpdate(BaseModel):
    customer_name: Optional[str] = None
    customer_phone: Optional[str] = None
    reservation_date: Optional[date] = None
    reservation_time: Optional[time] = None
    number_of_guests: Optional[int] = None
    status: Optional[str] = None


# ─────────────────────────────────────────────
# 🚀 FastAPI App
# ─────────────────────────────────────────────

app = FastAPI(title="Restaurant Booking API")

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


def get_db():
    db = SessionLocal()
    try:
        yield db
    finally:
        db.close()


# ─────────────────────────────────────────────
# 📌 Startup: create tables & seed data
# ─────────────────────────────────────────────

@app.on_event("startup")
def create_tables():
    Base.metadata.create_all(bind=engine)



# ─────────────────────────────────────────────
# 🔍 GET /api/tables  —  list all tables
# ─────────────────────────────────────────────

@app.get("/api/tables", response_model=List[AvailableTable])
def get_all_tables(db: Session = Depends(get_db)):
    tables = db.query(Table).all()
    return [AvailableTable(id=t.id, table_number=t.table_number, capacity=t.capacity)
            for t in tables]


# ─────────────────────────────────────────────
# 🔍 GET /api/tables/available
# ─────────────────────────────────────────────

@app.get("/api/tables/available", response_model=List[AvailableTable])
def get_available_tables(
    reservation_date: date,
    reservation_time: time,
    guests: int,
    db: Session = Depends(get_db)
):
    booked_table_ids = db.query(Reservation.table_id).filter(
        Reservation.reservation_date == reservation_date,
        Reservation.reservation_time == reservation_time
    ).all()
    booked_ids = [t[0] for t in booked_table_ids]
    tables = db.query(Table).filter(
        Table.capacity >= guests,
        ~Table.id.in_(booked_ids)
    ).all()
    return [AvailableTable(id=t.id, table_number=t.table_number, capacity=t.capacity)
            for t in tables]


# ─────────────────────────────────────────────
# 📝 POST /api/reservations  —  create
# ─────────────────────────────────────────────

@app.post("/api/reservations", status_code=201)
def create_reservation(data: ReservationCreate, db: Session = Depends(get_db)):
    # ກວດສອບໂຕະ
    table = db.query(Table).filter(Table.id == data.table_id).first()
    if not table:
        raise HTTPException(status_code=400, detail="ບໍ່ມີໂຕະນີ້")

    # Race-condition guard
    conflict = db.query(Reservation).filter(
        Reservation.table_id == data.table_id,
        Reservation.reservation_date == data.reservation_date,
        Reservation.reservation_time == data.reservation_time
    ).first()
    if conflict:
        raise HTTPException(status_code=409, detail="ໂຕະນີ້ຖືກຈອງໄປແລ້ວໃນເວລານີ້")

    new_res = Reservation(**data.dict())
    db.add(new_res)
    db.commit()
    db.refresh(new_res)
    return {"message": "ຈອງສຳເລັດ", "reservation_id": new_res.id}


# ─────────────────────────────────────────────
# 🔍 GET /api/reservations  —  list (filtered)
# ─────────────────────────────────────────────

@app.get("/api/reservations", response_model=List[ReservationResponse])
def get_reservations(
    skip: int = 0,
    limit: int = 100,
    status: str = None,
    date_from: date = None,
    date_to: date = None,
    db: Session = Depends(get_db)
):
    query = db.query(Reservation, Table.table_number).join(Table)
    if status:
        query = query.filter(Reservation.status == status)
    if date_from:
        query = query.filter(Reservation.reservation_date >= date_from)
    if date_to:
        query = query.filter(Reservation.reservation_date <= date_to)
    reservations = query.offset(skip).limit(limit).all()

    result = []
    for res, table_num in reservations:
        data = {c.name: getattr(res, c.name) for c in res.__table__.columns}
        data["table_number"] = table_num
        result.append(data)
    return result


# ─────────────────────────────────────────────
# 🔍 GET /api/reservations/{id}
# ─────────────────────────────────────────────

@app.get("/api/reservations/{reservation_id}", response_model=ReservationResponse)
def get_reservation(reservation_id: int, db: Session = Depends(get_db)):
    res = (
        db.query(Reservation, Table.table_number)
        .join(Table)
        .filter(Reservation.id == reservation_id)
        .first()
    )
    if not res:
        raise HTTPException(status_code=404, detail="ບໍ່ພົບຂໍ້ມູນການຈອງ")
    reservation, table_num = res
    data = {c.name: getattr(reservation, c.name) for c in reservation.__table__.columns}
    data["table_number"] = table_num
    return data


# ─────────────────────────────────────────────
# ✏️ PUT /api/reservations/{id}  —  update
# ─────────────────────────────────────────────

@app.put("/api/reservations/{reservation_id}", response_model=ReservationResponse)
def update_reservation(
    reservation_id: int,
    data: ReservationUpdate,
    db: Session = Depends(get_db)
):
    reservation = db.query(Reservation).filter(Reservation.id == reservation_id).first()
    if not reservation:
        raise HTTPException(status_code=404, detail="ບໍ່ພົບຂໍ້ມູນການຈອງ")

    update_data = data.dict(exclude_unset=True)
    for key, value in update_data.items():
        setattr(reservation, key, value)

    db.commit()
    db.refresh(reservation)

    table_num = (
        db.query(Table.table_number).filter(Table.id == reservation.table_id).first()[0]
    )
    result = {c.name: getattr(reservation, c.name) for c in reservation.__table__.columns}
    result["table_number"] = table_num
    return result


# ─────────────────────────────────────────────
# 🗑️ DELETE /api/reservations/{id}
# ─────────────────────────────────────────────

@app.delete("/api/reservations/{reservation_id}")
def delete_reservation(reservation_id: int, db: Session = Depends(get_db)):
    reservation = db.query(Reservation).filter(Reservation.id == reservation_id).first()
    if not reservation:
        raise HTTPException(status_code=404, detail="ບໍ່ພົບຂໍ້ມູນການຈອງ")
    db.delete(reservation)
    db.commit()
    return {"message": "✅ ລຶບຂໍ້ມູນການຈອງສຳເລັດ"}