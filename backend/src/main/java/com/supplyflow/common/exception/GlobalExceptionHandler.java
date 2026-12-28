package com.supplyflow.common.exception;

import org.springframework.http.HttpStatus;
import org.springframework.http.ProblemDetail;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.MethodArgumentNotValidException;
import org.springframework.web.bind.annotation.RestControllerAdvice;
import org.springframework.web.context.request.WebRequest;
import org.springframework.web.servlet.mvc.method.annotation.ResponseEntityExceptionHandler;

@RestControllerAdvice
public class GlobalExceptionHandler extends ResponseEntityExceptionHandler {

    @Override
    protected ResponseEntity<Object> handleMethodArgumentNotValid(
        MethodArgumentNotValidException exception,
        org.springframework.http.HttpHeaders headers,
        org.springframework.http.HttpStatusCode status,
        WebRequest request
    ) {
        ProblemDetail problem = ProblemDetail.forStatusAndDetail(
            HttpStatus.UNPROCESSABLE_ENTITY, "Request validation failed."
        );
        return handleExceptionInternal(exception, problem, headers, HttpStatus.UNPROCESSABLE_ENTITY, request);
    }

    @org.springframework.web.bind.annotation.ExceptionHandler(org.springframework.dao.DuplicateKeyException.class)
    public ResponseEntity<?> duplicate(org.springframework.dao.DuplicateKeyException error) {
        String message=String.valueOf(error.getMostSpecificCause().getMessage());
        String code=message.contains("users_username_key")?"DUPLICATE_USERNAME":
            message.contains("skus_barcode_key")?"DUPLICATE_BARCODE":
            message.contains("skus_code_key")?"DUPLICATE_SKU":"CONFLICT";
        return ResponseEntity.status(409).body(java.util.Map.of("code",code));
    }

    @org.springframework.web.bind.annotation.ExceptionHandler(org.springframework.dao.DataAccessException.class)
    public ResponseEntity<ProblemDetail> persistenceError() {
        return ResponseEntity.internalServerError().body(ProblemDetail.forStatus(HttpStatus.INTERNAL_SERVER_ERROR));
    }
}
