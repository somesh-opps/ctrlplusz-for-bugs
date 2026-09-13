from typing import List
from fastapi import APIRouter, HTTPException
from ..models.product import Product
from ..services.product_service import ProductService

router = APIRouter(prefix="/api/products", tags=["products"])


@router.get("", response_model=List[Product])
def get_products():
    return ProductService.get_all_products()


@router.get("/{product_id}", response_model=Product)
def get_product(product_id: str):
    product = ProductService.get_product_by_id(product_id)
    if not product:
        raise HTTPException(status_code=404, detail="Product not found")
    return product
