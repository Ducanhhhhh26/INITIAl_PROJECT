package com.supplyflow.common;

import java.util.*;
import org.springframework.http.HttpStatus;
import org.springframework.web.server.ResponseStatusException;

public record Input(Map<String,Object> fields) {
    public Input {
        fields.forEach((name,value) -> {
            if (value == null) return;
            boolean valid = switch (name) {
                case "locked","active" -> value instanceof Boolean;
                case "warehouseIds" -> value instanceof List<?>;
                case "version" -> value instanceof Integer || value instanceof Long;
                default -> value instanceof String;
            };
            if (!valid) throw new ResponseStatusException(HttpStatus.BAD_REQUEST);
        });
    }
    public static ResponseStatusException invalid() {
        return new ResponseStatusException(HttpStatus.UNPROCESSABLE_ENTITY);
    }
    public Input only(String... keys) {
        if(!Set.of(keys).containsAll(fields.keySet())) throw new ResponseStatusException(HttpStatus.BAD_REQUEST);
        return this;
    }
    public String text(String key) {
        if(!(fields.get(key) instanceof String s) || s.isBlank() || s.indexOf(0)>=0) throw invalid();
        return s.strip();
    }
    public static UUID uuid(Object raw) {
        try {
            if(raw instanceof String s && UUID.fromString(s).toString().equalsIgnoreCase(s)) return UUID.fromString(s);
        } catch(IllegalArgumentException ignored) { }
        if (raw != null) throw new ResponseStatusException(HttpStatus.BAD_REQUEST);
        throw invalid();
    }
    public long version() {
        Object raw=fields.get("version");
        if(!(raw instanceof Long || raw instanceof Integer) || ((Number)raw).longValue()<0) throw invalid();
        return ((Number)raw).longValue();
    }
    public static long offset(int page,int size) {
        if(page<0 || size<1 || size>100) throw new ResponseStatusException(HttpStatus.BAD_REQUEST);
        return (long)page*size;
    }
    public static void changed(int count,boolean exists) {
        if(count!=1) throw new ResponseStatusException(exists?HttpStatus.CONFLICT:HttpStatus.NOT_FOUND);
    }
    @Override public String toString() { return "Input[redacted]"; }
}
