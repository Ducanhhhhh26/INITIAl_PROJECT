package com.supplyflow.common.exception;

import org.springframework.http.HttpStatus;
import org.springframework.web.server.ResponseStatusException;

public class StockConflict extends ResponseStatusException {
    public StockConflict(String code) {
        super(HttpStatus.CONFLICT);
        getBody().setProperty("code",code);
    }
}
