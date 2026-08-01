import { describe, it, expect } from 'vitest';
import { AppError, NotFoundError, AuthError } from './error-handler.js';

describe('Error Classes', () => {
  it('AppError creates a correct error object', () => {
    const error = new AppError(400, 'BAD_REQUEST', 'Invalid input');
    expect(error).toBeInstanceOf(Error);
    expect(error.statusCode).toBe(400);
    expect(error.code).toBe('BAD_REQUEST');
    expect(error.message).toBe('Invalid input');
    expect(error.name).toBe('AppError');
  });

  it('NotFoundError creates a 404 error', () => {
    const error = new NotFoundError('User');
    expect(error).toBeInstanceOf(AppError);
    expect(error.statusCode).toBe(404);
    expect(error.code).toBe('NOT_FOUND');
    expect(error.message).toBe('User not found');
  });

  it('AuthError creates a 401 error', () => {
    const error = new AuthError('Not logged in');
    expect(error).toBeInstanceOf(AppError);
    expect(error.statusCode).toBe(401);
    expect(error.code).toBe('UNAUTHORIZED');
    expect(error.message).toBe('Not logged in');
  });
});
