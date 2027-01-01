import { Router, type Request, type Response } from "express";
import SeerrService from "../services/SeerrService";

const SeerrRoutes = Router();

SeerrRoutes.get("/requests", async (_req: Request, res: Response) => {
    res.json(await new SeerrService().listRequests());
});

export default SeerrRoutes;
