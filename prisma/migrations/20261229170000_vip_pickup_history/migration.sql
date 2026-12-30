ALTER TABLE "vip_visitor" ADD COLUMN "was_picked_up" BOOLEAN NOT NULL DEFAULT false;

UPDATE "vip_visitor" AS v
SET "was_picked_up" = true
WHERE v.status = 'Picked Up'
   OR EXISTS (
     SELECT 1 FROM "Notification" AS n
     WHERE n."vipId" = v.id AND n.type = 'VIP_IN_PROGRESS'
       AND n.title LIKE 'VIP Visitor Picked Up (%'
   )
   OR v.id IN (
     SELECT data->>'requestId' FROM "PushDelivery"
     WHERE data->>'type' = 'VIP_IN_PROGRESS' AND data->>'status' = 'Picked Up'
   );
