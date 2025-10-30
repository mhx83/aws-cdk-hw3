import boto3
import time
import os
import urllib.request

s3_client = boto3.client("s3")

def lambda_handler(event, context):
    bucket_name = os.environ["BUCKET_NAME"]
    plotting_api_url = os.environ.get("PLOTTING_API_URL")

    # Simulate object changes in S3
    s3_client.put_object(Bucket=bucket_name, Key="assignment1.txt", Body="File1")
    time.sleep(3)

    s3_client.put_object(Bucket=bucket_name, Key="assignment1.txt", Body="Updated content")
    time.sleep(3)

    s3_client.delete_object(Bucket=bucket_name, Key="assignment1.txt")
    time.sleep(3)

    s3_client.put_object(Bucket=bucket_name, Key="assignment2.txt", Body="File2")
    time.sleep(3)

    # Optionally call the plotting API if available
    if plotting_api_url:
        with urllib.request.urlopen(plotting_api_url) as response:
            result = response.read().decode("utf-8")
            print("Plotting API response:", result)

    return {"statusCode": 200, "body": "Driver lambda executed successfully."}
