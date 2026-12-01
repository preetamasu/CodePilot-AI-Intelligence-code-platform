def handler(event, context):
    from app.services.ingestion_services import index_repository

    return index_repository(event["repository_id"])
