import os
from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker, DeclarativeBase

DB_PATH = os.path.join(os.path.dirname(os.path.dirname(__file__)), "data.db")
DATABASE_URL = f"sqlite:///{DB_PATH}"

engine = create_engine(DATABASE_URL, connect_args={"check_same_thread": False})
SessionLocal = sessionmaker(autocommit=False, autoflush=False, bind=engine)


class Base(DeclarativeBase):
    pass


def get_db():
    db = SessionLocal()
    try:
        yield db
    finally:
        db.close()


def init_db():
    from app.models import Page, Session, Annotation, Region  # noqa: F401
    Base.metadata.create_all(bind=engine)
    _migrate_regions_table()


def _migrate_regions_table():
    """Migrate existing DBs: add new columns and relax NOT NULL on x/y/width/height."""
    from sqlalchemy import inspect, text
    inspector = inspect(engine)
    if "regions" not in inspector.get_table_names():
        return

    existing = {col["name"] for col in inspector.get_columns("regions")}

    # Check if x/y/width/height still have NOT NULL — if so, recreate the table
    cols = {c["name"]: c for c in inspector.get_columns("regions")}
    needs_rebuild = (
        "shape_type" not in existing
        or ("x" in cols and cols["x"]["nullable"] is False)
    )

    if needs_rebuild:
        with engine.begin() as conn:
            conn.execute(text("""
                CREATE TABLE IF NOT EXISTS regions_new (
                    id INTEGER PRIMARY KEY AUTOINCREMENT,
                    annotation_id INTEGER NOT NULL REFERENCES annotations(id) ON DELETE CASCADE,
                    region_type TEXT NOT NULL,
                    title TEXT,
                    shape_type TEXT NOT NULL DEFAULT 'rect',
                    x REAL,
                    y REAL,
                    width REAL,
                    height REAL,
                    points TEXT
                )
            """))
            conn.execute(text("""
                INSERT INTO regions_new (id, annotation_id, region_type, title, shape_type, x, y, width, height, points)
                SELECT id, annotation_id, region_type, title,
                       COALESCE(shape_type, 'rect'), x, y, width, height,
                       points
                FROM regions
            """))
            conn.execute(text("DROP TABLE regions"))
            conn.execute(text("ALTER TABLE regions_new RENAME TO regions"))
    else:
        # Just ensure new columns exist
        if "points" not in existing:
            with engine.begin() as conn:
                conn.execute(text("ALTER TABLE regions ADD COLUMN points TEXT"))

    # Add page_number to annotations if missing
    if "annotations" in inspector.get_table_names():
        existing_ann = {col["name"] for col in inspector.get_columns("annotations")}
        if "page_number" not in existing_ann:
            with engine.begin() as conn:
                conn.execute(text("ALTER TABLE annotations ADD COLUMN page_number TEXT"))
