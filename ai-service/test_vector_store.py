
from app.services.vector_store_service import (
    VectorStoreService
)


def main():

    service = VectorStoreService()

    try:

        created = service.ensure_collection()

        if created:
            print("Collection created successfully!")
        else:
            print("Collection already exists.")

        info = service.get_collection_info()
        config = info.config.params.vectors

        print(f"\nCollection: {service.collection_name}")
        print(f"Dimensions: {config.size}")
        print(f"Distance: {config.distance.value}")
        print(f"Points count: {info.points_count}")
        print(f"Status: {info.status.value}")

        print("\nPayload Indexes:")

        for name, schema in info.payload_schema.items():
            print(f" - {name}: {schema.data_type.value}")

        print("\nVector Store initialized successfully!")

    finally:
        service.close()


if __name__ == "__main__":
    main()
