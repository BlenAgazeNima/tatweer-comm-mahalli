import logging

from io import BytesIO
from uuid import UUID, uuid4
from datetime import datetime, timezone

from PIL import Image, ImageOps, UnidentifiedImageError

from fastapi import (
    APIRouter,
    Depends,
    HTTPException,
    UploadFile,
    File
)

from app.services.auth_service import require_roles
from app.services.admin_service import get_admin_client

from app.routers.producer_products import (
    get_owned_business,
    get_owned_product
)


router = APIRouter(
    prefix="/api/producer/images",
    tags=["Producer Images"]
)

logger = logging.getLogger(__name__)

BUCKET_NAME = "product-images"
MAX_FILE_SIZE = 5 * 1024 * 1024

ALLOWED_TYPES = {
    "image/jpeg",
    "image/png",
    "image/webp"
}


# ==========================================
# UPLOAD PRODUCT IMAGE
# ==========================================

@router.post("/{product_id}", status_code=201)
def upload_product_image(
    product_id: UUID,
    file: UploadFile = File(...),
    user: dict = Depends(require_roles("producer"))
):

    client = get_admin_client()

    business = get_owned_business(user["id"], for_content=True)

    product = get_owned_product(
        client,
        product_id,
        business["id"]
    )

    if product["status"] == "archived":
        raise HTTPException(
            status_code=409,
            detail="Restore this product before uploading images."
        )

    optimized_image = optimize_image(file)

    # Generate a unique storage path
    storage_path = (
        f"{business['id']}/"
        f"{product_id}/"
        f"{uuid4()}.webp"
    )

    try:

        client.storage.from_(BUCKET_NAME).upload(
            path=storage_path,
            file=optimized_image,
            file_options={
                "content-type": "image/webp"
            }
        )

    except Exception:

        logger.exception("Image upload failed.")

        raise HTTPException(
            status_code=500,
            detail="Unable to upload image."
        )

    image_url = (
        client.storage
        .from_(BUCKET_NAME)
        .get_public_url(storage_path)
    )

    # Update product image URL
    try:

        response = (
            client.table("products")
            .update({
                "image_url": image_url,
                "updated_at": (
                    datetime.now(timezone.utc).isoformat()
                )
            })
            .eq("id", str(product_id))
            .eq("producer_id", business["id"])
            .neq("status", "archived")
            .execute()
        )

        if not response.data:
            raise RuntimeError("Product update failed.")

    except Exception:

        # Remove uploaded file if database update fails
        try:
            client.storage.from_(BUCKET_NAME).remove(
                [storage_path]
            )
        except Exception:
            logger.exception("Image cleanup failed.")

        raise HTTPException(
            status_code=500,
            detail="Unable to update product image."
        )

    return {
        "message": "Product image uploaded successfully.",
        "product_id": str(product_id),
        "image_url": image_url
    }


def optimize_image(file: UploadFile) -> bytes:
    # Validate file type
    if file.content_type not in ALLOWED_TYPES:
        raise HTTPException(
            status_code=415,
            detail="Only JPEG, PNG and WebP images are allowed."
        )

    # Read a limited amount of data
    content = file.file.read(MAX_FILE_SIZE + 1)

    if len(content) > MAX_FILE_SIZE:
        raise HTTPException(
            status_code=413,
            detail="Image must not exceed 5 MB."
        )

    if not content:
        raise HTTPException(
            status_code=422,
            detail="The uploaded file is empty."
        )

    # Validate and optimize the actual image
    try:

        with Image.open(BytesIO(content)) as image:

            if image.format not in {
                "JPEG", "PNG", "WEBP"
            }:
                raise ValueError("Unsupported image format.")

            if image.width * image.height > 25_000_000:
                raise ValueError("Image dimensions are too large.")

            image = ImageOps.exif_transpose(image)

            image.thumbnail((1600, 1600))

            if image.mode not in ("RGB", "RGBA"):
                image = image.convert("RGBA")

            output = BytesIO()

            image.save(
                output,
                format="WEBP",
                quality=85
            )

            optimized_image = output.getvalue()

    except (
        UnidentifiedImageError,
        Image.DecompressionBombError,
        OSError,
        ValueError
    ):
        raise HTTPException(
            status_code=422,
            detail="Invalid or unsupported image."
        )

    if len(optimized_image) > MAX_FILE_SIZE:
        raise HTTPException(
            status_code=413,
            detail="Optimized image exceeds the storage limit."
        )

    return optimized_image
