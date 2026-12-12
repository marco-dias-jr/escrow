import {
  ArgumentsHost,
  Catch,
  ExceptionFilter,
  HttpStatus,
} from '@nestjs/common';
import type { Response } from 'express';
import { ZodError } from 'zod';
import {
  DomainError,
  InvalidStateTransitionError,
  MilestoneNotFoundError,
  UnauthorizedTransitionActorError,
} from '../../domain/errors/domain.error.js';

@Catch(DomainError, ZodError)
export class DomainExceptionFilter implements ExceptionFilter {
  catch(exception: DomainError | ZodError, host: ArgumentsHost): void {
    const res = host.switchToHttp().getResponse<Response>();

    if (exception instanceof ZodError) {
      res.status(HttpStatus.BAD_REQUEST).json({
        statusCode: HttpStatus.BAD_REQUEST,
        error: 'VALIDATION_ERROR',
        message: exception.issues[0]?.message ?? 'Invalid request payload',
        issues: exception.issues,
      });
      return;
    }

    let status = HttpStatus.BAD_REQUEST;
    if (exception instanceof UnauthorizedTransitionActorError) {
      status = HttpStatus.FORBIDDEN;
    } else if (exception instanceof MilestoneNotFoundError) {
      status = HttpStatus.NOT_FOUND;
    } else if (exception instanceof InvalidStateTransitionError) {
      status = HttpStatus.CONFLICT;
    }

    res.status(status).json({
      statusCode: status,
      error: exception.code,
      message: exception.message,
    });
  }
}
