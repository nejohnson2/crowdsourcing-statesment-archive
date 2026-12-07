from pydantic import BaseModel, Field, model_validator


class PointSchema(BaseModel):
    x: float = Field(ge=0, le=1)
    y: float = Field(ge=0, le=1)


class RegionSubmission(BaseModel):
    region_type: str
    title: str | None = None
    shape_type: str = "rect"  # "rect" or "polygon"
    # Rectangle fields (required when shape_type == "rect")
    x: float | None = Field(default=None, ge=0, le=1)
    y: float | None = Field(default=None, ge=0, le=1)
    width: float | None = Field(default=None, gt=0, le=1)
    height: float | None = Field(default=None, gt=0, le=1)
    # Polygon fields (required when shape_type == "polygon")
    points: list[PointSchema] | None = None

    @model_validator(mode="after")
    def check_shape_fields(self):
        if self.shape_type == "rect":
            if any(v is None for v in (self.x, self.y, self.width, self.height)):
                raise ValueError("x, y, width, height are required for rect regions")
        elif self.shape_type == "polygon":
            if not self.points or len(self.points) < 3:
                raise ValueError("At least 3 points are required for polygon regions")
        else:
            raise ValueError(f"Invalid shape_type: {self.shape_type}")
        return self


class AnnotationSubmission(BaseModel):
    publication_date: str | None = None
    page_number: str | None = None
    regions: list[RegionSubmission]


class PageResponse(BaseModel):
    id: int
    filename: str
    image_url: str


class StatsResponse(BaseModel):
    total_pages: int
    not_started: int
    in_progress: int
    complete: int
    pct_not_started: float
    pct_in_progress: float
    pct_complete: float
    total_annotations: int
    unique_sessions: int


class PageListItem(BaseModel):
    id: int
    filename: str
    annotation_count: int
    status: str


class PaginatedPages(BaseModel):
    pages: list[PageListItem]
    total: int
    page: int
    per_page: int
