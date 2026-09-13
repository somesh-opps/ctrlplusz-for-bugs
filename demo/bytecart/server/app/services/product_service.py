from typing import List, Optional
from ..models.product import Product
from ..storage import Storage


class ProductService:
    @staticmethod
    def get_all_products() -> List[Product]:
        return Storage.get_products()

    @staticmethod
    def get_product_by_id(product_id: str) -> Optional[Product]:
        return Storage.get_product(product_id)
