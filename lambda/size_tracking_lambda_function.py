import boto3
import time
import os

dynamodb = boto3.resource("dynamodb")
s3_client = boto3.client("s3")

def lambda_handler(event, context):
    bucket_name = os.environ["BUCKET_NAME"]
    table_name = os.environ["TABLE_NAME"]
    table = dynamodb.Table(table_name)

    total_size = 0
    total_objects = 0

    paginator = s3_client.get_paginator("list_objects_v2")
    for page in paginator.paginate(Bucket=bucket_name):
        if "Contents" in page:
            for obj in page["Contents"]:
                total_objects += 1
                total_size += obj["Size"]

    timestamp = int(time.time())
    item = {
        "bucket_name": bucket_name,
        "timestamp": timestamp,
        "size_bytes": total_size,
        "total_objects": total_objects,
    }

    table.put_item(Item=item)
    return {
        "statusCode": 200,
        "body": f"Recorded {total_objects} objects ({total_size} bytes) for bucket {bucket_name} at {timestamp}",
    }
