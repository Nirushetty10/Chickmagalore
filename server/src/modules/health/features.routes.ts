import { Router } from "express";
import { getEmailSender } from "../../integrations/email.js";

export const featuresRouter = Router();

/** Lets the UI be honest about what this deployment can actually do (e.g. whether email can be delivered). */
featuresRouter.get("/features", (_req, res) => {
  res.json({ emailDelivery: getEmailSender().mode });
});
