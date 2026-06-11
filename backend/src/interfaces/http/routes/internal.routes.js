'use strict';

const { Router } = require('express');
const { z } = require('zod');
const { Protocol } = require('../../../domain/enums');
const { asyncHandler } = require('../asyncHandler');
const { validate } = require('../middleware/validate');
const { internalOnly } = require('../middleware/auth');

const featuresSchema = z
  .object({
    flowDuration: z.number(),
    packetCount: z.number(),
    byteCount: z.number(),
    packetRate: z.number(),
    byteRate: z.number(),
    avgPacketSize: z.number().optional(),
    fwdPackets: z.number().optional(),
    bwdPackets: z.number().optional(),
    synCount: z.number().optional(),
    ackCount: z.number().optional(),
    finCount: z.number().optional(),
    rstCount: z.number().optional(),
    pshCount: z.number().optional(),
    urgCount: z.number().optional(),
  })
  .passthrough();

const flowSchema = z.object({
  flowId: z.string().optional(),
  sourceIP: z.string(),
  destinationIP: z.string(),
  sourcePort: z.number(),
  destinationPort: z.number(),
  protocol: z.nativeEnum(Protocol),
  features: featuresSchema,
  startTime: z.coerce.date(),
  endTime: z.coerce.date(),
});

const ingestBody = z.object({ flows: z.array(flowSchema).min(1).max(500) });

/**
 * Service-to-service flow ingest from the capture service. Guarded by a shared secret.
 * Accepts a batch and runs each flow through the detection pipeline. Errors on
 * individual flows are isolated so one bad flow can't fail the whole batch.
 */
function internalRoutes({ flowIngestService, logger }) {
  const router = Router();
  router.use(internalOnly);

  router.post(
    '/flows/ingest',
    validate({ body: ingestBody }),
    asyncHandler(async (req, res) => {
      const { flows } = req.body;
      const results = await Promise.allSettled(
        flows.map((f) => flowIngestService.ingest({ ...f, timestamp: new Date() }, req.requestId)),
      );
      const accepted = results.filter((r) => r.status === 'fulfilled').length;
      const failed = results.length - accepted;
      if (failed) logger.warn({ failed, accepted }, 'Some flows failed ingest');
      res.status(202).json({ accepted, failed });
    }),
  );

  return router;
}

module.exports = { internalRoutes };
