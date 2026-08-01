import { AppError, NotFoundError, errorHandler } from "../../server/middleware/error-handler";
import { sendSuccess } from "../../server/lib/api-response";
import type { Request, Response, NextFunction } from "express";

const mockRes = () => {
  const res: Partial<Response> = {};
  res.status = (code) => {
    (res as any).statusCode = code;
    return res as Response;
  };
  res.json = (data) => {
    (res as any).data = data;
    return res as Response;
  };
  return res as Response;
};

async function runTests() {
  let passed = true;

  try {
    // Test 1: sendSuccess
    const res1 = mockRes();
    sendSuccess(res1, { foo: "bar" });
    if ((res1 as any).statusCode !== 200 || (res1 as any).data.success !== true || (res1 as any).data.data.foo !== "bar") {
      console.error("Test 1 Failed: sendSuccess");
      passed = false;
    }

    // Test 2: AppError
    const res2 = mockRes();
    const err = new NotFoundError("User");
    errorHandler(err, {} as Request, res2, (() => {}) as NextFunction);
    if ((res2 as any).statusCode !== 404 || (res2 as any).data.success !== false || (res2 as any).data.error.code !== "NOT_FOUND") {
      console.error("Test 2 Failed: errorHandler with AppError");
      passed = false;
    }

    // Test 3: Generic Error
    const res3 = mockRes();
    const genericErr = new Error("Some hidden secret");
    errorHandler(genericErr, {} as Request, res3, (() => {}) as NextFunction);
    if ((res3 as any).statusCode !== 500 || (res3 as any).data.success !== false || (res3 as any).data.error.code !== "INTERNAL_ERROR") {
      console.error("Test 3 Failed: errorHandler with generic Error");
      passed = false;
    }

    if (passed) {
      console.log("ALL TESTS PASSED");
    }
  } catch (e) {
    console.error("TEST SCRIPT ERROR", e);
    process.exit(1);
  }
}

runTests();
