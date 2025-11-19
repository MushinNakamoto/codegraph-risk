// fixtures/ts-express-mid/index.ts
import express from 'express';
import { router } from './controllers';

const app = express();
app.use('/api', router);
app.listen(3000);
