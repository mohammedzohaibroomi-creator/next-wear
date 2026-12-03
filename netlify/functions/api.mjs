import serverless from 'serverless-http';
import { withLambda } from '@netlify/aws-lambda-compat';
import app from '../../server/index.js';

const lambdaHandler = serverless(app);

export default withLambda(async (event, context) => {
  return lambdaHandler(event, context);
});

export const config = {
  path: ['/api/*', '/uploads/*'],
};
