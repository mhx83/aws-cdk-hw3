import {
    Stack,
    StackProps,
    Duration,
    RemovalPolicy,
    aws_s3 as s3,
    aws_dynamodb as dynamodb,
    aws_lambda as lambda,
    aws_s3_notifications as s3n,
    aws_apigateway as apigw,
  } from "aws-cdk-lib";
  import { Construct } from "constructs";
  
  export class AppStack extends Stack {
    constructor(scope: Construct, id: string, props?: StackProps) {
      super(scope, id, props);
  
      //
      // 1. Storage layer: S3 bucket + DynamoDB table (+ GSI)
      //
      const bucket = new s3.Bucket(this, "TrackingBucket", {
        removalPolicy: RemovalPolicy.DESTROY,
        autoDeleteObjects: true,
      });
  
      const table = new dynamodb.Table(this, "SizeHistoryTable", {
        partitionKey: {
          name: "bucket_name",
          type: dynamodb.AttributeType.STRING,
        },
        sortKey: {
          name: "timestamp",
          type: dynamodb.AttributeType.NUMBER,
        },
        billingMode: dynamodb.BillingMode.PAY_PER_REQUEST,
        removalPolicy: RemovalPolicy.DESTROY,
      });
  
      table.addGlobalSecondaryIndex({
        indexName: "MaxSizeIndex",
        partitionKey: {
          name: "bucket_name",
          type: dynamodb.AttributeType.STRING,
        },
        sortKey: {
          name: "size_bytes",
          type: dynamodb.AttributeType.NUMBER,
        },
        projectionType: dynamodb.ProjectionType.ALL,
      });
  
      //
      // 2. Lambda functions
      //
  
      // Lambda: size tracking
      const sizeTrackingLambda = new lambda.Function(
        this,
        "SizeTrackingLambda",
        {
          runtime: lambda.Runtime.PYTHON_3_9,
          handler: "size_tracking_lambda_function.lambda_handler",
          code: lambda.Code.fromAsset("lambda"),
          timeout: Duration.seconds(30),
          environment: {
            BUCKET_NAME: bucket.bucketName,
            TABLE_NAME: table.tableName,
          },
        }
      );
  
      // Lambda: plotting
      const plottingLambda = new lambda.Function(this, "PlottingLambda", {
          runtime: lambda.Runtime.PYTHON_3_9,
          handler: "plotting_lambda_function.lambda_handler",
          code: lambda.Code.fromAsset("lambda"),
          timeout: Duration.seconds(60),
          environment: {
            BUCKET_NAME: bucket.bucketName,
            TABLE_NAME: table.tableName,
          },
        }
      );
  
      // Lambda: driver
      const driverLambda = new lambda.Function(this, "DriverLambda", {
        runtime: lambda.Runtime.PYTHON_3_9,
        handler: "driver_lambda_function.lambda_handler",
        code: lambda.Code.fromAsset("lambda"),
        timeout: Duration.seconds(60),
        environment: {
          BUCKET_NAME: bucket.bucketName,
          // we could inject PLOTTING_API_URL later if needed
        },
      });
  
      //
      // 3. Permissions
      //
      table.grantReadWriteData(sizeTrackingLambda);
      table.grantReadData(plottingLambda);
  
      bucket.grantReadWrite(driverLambda);
      bucket.grantReadWrite(sizeTrackingLambda);
      bucket.grantReadWrite(plottingLambda);
  
      //
      // 4. S3 -> sizeTrackingLambda event triggers
      //
      bucket.addEventNotification(
        s3.EventType.OBJECT_CREATED,
        new s3n.LambdaDestination(sizeTrackingLambda)
      );
      bucket.addEventNotification(
        s3.EventType.OBJECT_REMOVED,
        new s3n.LambdaDestination(sizeTrackingLambda)
      );
  
      //
      // 5. API Gateway
      //
      const api = new apigw.RestApi(this, "S3TrackingApi", {
        restApiName: "S3 Tracking API",
        deployOptions: { stageName: "prod" },
      });
  
      const driverIntegration = new apigw.LambdaIntegration(driverLambda);
      const plotIntegration = new apigw.LambdaIntegration(plottingLambda);
  
      api.root.addResource("driver").addMethod("GET", driverIntegration);
      api.root.addResource("plot").addMethod("GET", plotIntegration);
  
      // Done. One stack contains:
      // - S3 bucket
      // - DynamoDB table + GSI
      // - 3 Lambdas
      // - S3 event trigger to sizeTrackingLambda
      // - API Gateway with /driver and /plot
    }
  }
  