// import * as cdk from "aws-cdk-lib";
// import { Hw3CdkProjectStack } from "../lib/hw3-cdk-project-stack";

// const app = new cdk.App();
// new Hw3CdkProjectStack(app, "Hw3CdkProjectStack", {
//   env: { region: "us-east-1" },
// });


import * as cdk from "aws-cdk-lib";
import { AppStack } from "../lib/app-stack";

const app = new cdk.App();

new AppStack(app, "Hw3CdkProjectStack", {
  env: { region: "us-east-1" },
});
