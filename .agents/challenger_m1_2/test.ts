import { sendSuccess } from "../../server/lib/api-response";
import { 
  AppError, NotFoundError, AuthError, PermissionError, 
  ValidationError, RateLimitError, errorHandler, wrapAsync 
} from "../../server/middleware/error-handler";
import { BaseController } from "../../server/controllers/base.controller";

const mockRes = () => {
  const res: any = {};
  res.status = (code: number) => {
    res.statusCode = code;
    return res;
  };
  res.json = (data: any) => {
    res.data = data;
    return res;
  };
  return res;
};

const mockReq = () => ({});
const mockNext = () => (err?: any) => {};

console.log("Testing api-response.ts...");
const res1 = mockRes();
sendSuccess(res1, { user: "test" }, 201);
console.assert(res1.statusCode === 201, "Expected statusCode 201");
console.assert(res1.data.success === true, "Expected success true");
console.assert(res1.data.data.user === "test", "Expected data.user test");

console.log("Testing base.controller.ts...");
class TestController extends BaseController {
  test(res: any) {
    return this.sendSuccess(res, { ok: true });
  }
}
const res2 = mockRes();
new TestController().test(res2);
console.assert(res2.statusCode === 200, "Expected statusCode 200");

console.log("Testing error-handler.ts...");
const res3 = mockRes();
const err = new NotFoundError("User");
errorHandler(err, mockReq() as any, res3 as any, mockNext());
console.assert(res3.statusCode === 404, "Expected statusCode 404");
console.assert(res3.data.success === false, "Expected success false");
console.assert(res3.data.error.code === "NOT_FOUND", "Expected code NOT_FOUND");
console.assert(res3.data.error.message === "User not found", "Expected message 'User not found'");

const res4 = mockRes();
const genericErr = new Error("Boom");
errorHandler(genericErr, mockReq() as any, res4 as any, mockNext());
console.assert(res4.statusCode === 500, "Expected statusCode 500");
console.assert(res4.data.error.code === "INTERNAL_ERROR", "Expected code INTERNAL_ERROR");

console.log("Testing wrapAsync...");
let nextCalledWith: any = null;
const next = (err: any) => { nextCalledWith = err; };
const failingAsync = async (req: any, res: any, next: any) => {
  throw new Error("Async boom");
};
const wrapped = wrapAsync(failingAsync as any);
wrapped(mockReq() as any, mockRes() as any, next);
setTimeout(() => {
  console.assert(nextCalledWith && nextCalledWith.message === "Async boom", "Expected next to be called with error");
  console.log("All tests passed.");
}, 100);
