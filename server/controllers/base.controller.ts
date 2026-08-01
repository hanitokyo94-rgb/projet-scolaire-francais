import { Response } from "express";
import { sendSuccess } from "../lib/api-response.js";

export abstract class BaseController {
  protected sendSuccess<T>(res: Response, data: T, status = 200) {
    return sendSuccess(res, data, status);
  }
}
