import serverless from 'serverless-http';
import { createTutorApp } from '../../src/server/apiApp';

const app = createTutorApp();

export const handler = serverless(app);
