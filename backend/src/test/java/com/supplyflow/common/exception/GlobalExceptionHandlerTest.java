package com.supplyflow.common.exception;

import org.junit.jupiter.api.Test;
import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpStatus;
import org.springframework.http.ProblemDetail;
import org.springframework.mock.web.MockHttpServletRequest;
import org.springframework.web.bind.MethodArgumentNotValidException;
import org.springframework.web.context.request.ServletWebRequest;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.Mockito.mock;

class GlobalExceptionHandlerTest {

    @Test
    void invalidRequestReturnsUnprocessableEntityWithSafeDetail() {
        var handler = new GlobalExceptionHandler();
        var response = handler.handleMethodArgumentNotValid(
            mock(MethodArgumentNotValidException.class),
            new HttpHeaders(),
            HttpStatus.BAD_REQUEST,
            new ServletWebRequest(new MockHttpServletRequest())
        );

        assertThat(response.getStatusCode()).isEqualTo(HttpStatus.UNPROCESSABLE_ENTITY);
        assertThat(response.getBody()).isInstanceOfSatisfying(ProblemDetail.class, problem ->
            assertThat(problem.getDetail()).isEqualTo("Request validation failed.")
        );
    }
}
