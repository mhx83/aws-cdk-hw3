import boto3
import time
import os
import io
import matplotlib
matplotlib.use("Agg")
import matplotlib.pyplot as plt
from boto3.dynamodb.conditions import Key

dynamodb = boto3.resource("dynamodb")
s3_client = boto3.client("s3")

def lambda_handler(event, context):
    bucket_name = os.environ["BUCKET_NAME"]
    table_name = os.environ["TABLE_NAME"]
    table = dynamodb.Table(table_name)

    now_ts = int(time.time())
    start_ts = now_ts - 60

    # Query recent records
    resp_recent = table.query(
        KeyConditionExpression=Key("bucket_name").eq(bucket_name)
        & Key("timestamp").between(start_ts, now_ts)
    )
    recent_items = resp_recent.get("Items", [])
    timestamps = [item["timestamp"] for item in recent_items]
    sizes = [item["size_bytes"] for item in recent_items]

    # Query maximum size (via GSI)
    resp_max = table.query(
        IndexName="MaxSizeIndex",
        KeyConditionExpression=Key("bucket_name").eq(bucket_name),
        ScanIndexForward=False,
        Limit=1,
    )
    max_items = resp_max.get("Items", [])
    max_size = max_items[0]["size_bytes"] if max_items else 0

    # Generate plot
    plt.figure(figsize=(8, 6))
    if timestamps and sizes:
        plt.plot(timestamps, sizes, marker="o", linestyle="-", label="Recent Bucket Size")
    else:
        plt.plot([now_ts], [0], marker="o", linestyle="-", label="Recent Bucket Size")

    plt.axhline(y=max_size, linestyle="--", label=f"Max Size: {max_size}")
    plt.xlabel("Timestamp")
    plt.ylabel("Size (bytes)")
    plt.title("Bucket Size Change (Last 60s)")
    plt.legend()

    buf = io.BytesIO()
    plt.savefig(buf, format="png")
    plt.close()
    buf.seek(0)

    # Upload to S3
    s3_client.put_object(
        Bucket=bucket_name,
        Key="plot",
        Body=buf.getvalue(),
        ContentType="image/png",
    )

    return {
        "statusCode": 200,
        "body": "Plot generated and uploaded to S3 as 'plot'."
    }
