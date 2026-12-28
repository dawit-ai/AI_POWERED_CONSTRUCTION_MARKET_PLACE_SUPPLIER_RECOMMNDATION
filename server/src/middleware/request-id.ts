import type { RequestHandler } from 'express';
import { randomUUID } from 'node:crypto';

const MAX_INCOMING_REQUEST_ID_LENGTH = 128;

export const requestId: RequestHandler = (req, res, next) => {
  const incoming = req.header('x-request-id');
  const id =
    incoming && incoming.length > 0 && incoming.length <= MAX_INCOMING_REQUEST_ID_LENGTH
      ? incoming
      : randomUUID();

  res.locals.requestId = id;
  res.setHeader('x-request-id', id);
  next();
};
