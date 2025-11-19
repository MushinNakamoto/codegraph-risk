// fixtures/ts-express-small/index.ts
import express from 'express';
import { db } from './db';
import { fetchExternalData } from './api';

const app = express();

app.get('/users', (req, res) => {
  res.json(db.query('SELECT * FROM users'));
});

app.get('/posts', (req, res) => {
  res.json(db.query('SELECT * FROM posts'));
});

app.get('/external', async (req, res) => {
  const data = await fetchExternalData();
  res.json(data);
});

app.listen(3000);
