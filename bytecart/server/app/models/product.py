from typing import List, Optional
from pydantic import BaseModel, Field


class ProductSpec(BaseModel):
    label: str
    value: str


class Product(BaseModel):
    id: str
    name: str
    eyebrow: str
    description: str
    longDescription: str
    price: int
    rating: float
    reviewCount: int
    category: str
    image: str
    accent: str
    badge: Optional[str] = None
    specs: List[ProductSpec] = Field(default_factory=list)
