// fixtures/ts-express-mid/controllers.ts
import express from 'express';
import { getServiceA, getServiceB } from './services';

export const router = express.Router();

router.get('/a1', (req, res) => res.json(getServiceA()));
router.get('/a2', (req, res) => res.json(getServiceA()));
router.get('/a3', (req, res) => res.json(getServiceA()));

router.post('/b1', (req, res) => res.json(getServiceB()));
router.post('/b2', (req, res) => res.json(getServiceB()));
router.put('/b3', (req, res) => res.json(getServiceB()));
router.delete('/b4', (req, res) => res.json(getServiceB()));
