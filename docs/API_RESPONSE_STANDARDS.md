# API Response Standards

## Overview

This document outlines the standardized response format for all API endpoints in the Fintra API. Following these standards ensures consistency, predictability, and ease of integration for API consumers.

## Table of Contents

- [Response Structure](#response-structure)
- [Success Responses](#success-responses)
- [Error Responses](#error-responses)
- [HTTP Status Codes](#http-status-codes)
- [Error Codes](#error-codes)
- [Examples](#examples)
- [Best Practices](#best-practices)

---

## Response Structure

All API responses follow a consistent JSON structure with the following properties:

### Success Response Structure

```json
{
  "success": true,
  "data": {},
  "message": "Optional success message",
  "metadata": {
    "timestamp": "2024-01-01T00:00:00.000Z"
  }
}
```

### Error Response Structure

```json
{
  "success": false,
  "error": {
    "code": "ERROR_CODE",
    "message": "Human-readable error message",
    "details": []
  },
  "metadata": {
    "timestamp": "2024-01-01T00:00:00.000Z",
    "path": "/api/resource",
    "method": "POST"
  }
}
```

---

## Success Responses

### Standard Success Response (200 OK)

Used for successful GET, PUT, PATCH requests.

```json
{
  "success": true,
  "data": {
    "id": "123e4567-e89b-12d3-a456-426614174000",
    "name": "John Doe",
    "email": "john@example.com"
  },
  "message": "User retrieved successfully",
  "metadata": {
    "timestamp": "2024-01-01T12:00:00.000Z"
  }
}
```

**HTTP Status:** `200 OK`

**Usage:**
```typescript
return sendSuccess(res, userData, "User retrieved successfully");
```

---

### Created Response (201 Created)

Used for successful POST requests that create a new resource.

```json
{
  "success": true,
  "data": {
    "id": "123e4567-e89b-12d3-a456-426614174000",
    "name": "New User",
    "email": "newuser@example.com",
    "createdAt": "2024-01-01T12:00:00.000Z"
  },
  "message": "User created successfully",
  "metadata": {
    "timestamp": "2024-01-01T12:00:00.000Z"
  }
}
```

**HTTP Status:** `201 Created`

**Usage:**
```typescript
return sendCreated(res, newUser, "User created successfully");
```

---

### No Content Response (204 No Content)

Used for successful DELETE requests or operations that don't return data.

**HTTP Status:** `204 No Content`

**Body:** Empty (no content)

**Usage:**
```typescript
return sendNoContent(res);
```

---

### Paginated Response (200 OK)

Used for list endpoints that support pagination.

```json
{
  "success": true,
  "data": [
    {
      "id": "1",
      "name": "User 1"
    },
    {
      "id": "2",
      "name": "User 2"
    }
  ],
  "pagination": {
    "page": 1,
    "limit": 10,
    "total": 100,
    "totalPages": 10,
    "hasNextPage": true,
    "hasPreviousPage": false
  },
  "message": "Users retrieved successfully",
  "metadata": {
    "timestamp": "2024-01-01T12:00:00.000Z"
  }
}
```

**HTTP Status:** `200 OK`

**Usage:**
```typescript
const { page, limit } = extractPaginationParams(req.query);
const pagination = calculatePagination(page, limit, total);
return sendPaginated(res, users, pagination, "Users retrieved successfully");
```

---

## Error Responses

### Bad Request (400)

Invalid request parameters or malformed request.

```json
{
  "success": false,
  "error": {
    "code": "VALIDATION_ERROR",
    "message": "Validation failed",
    "details": [
      {
        "field": "email",
        "message": "Invalid email format",
        "constraint": "format"
      }
    ]
  },
  "metadata": {
    "timestamp": "2024-01-01T12:00:00.000Z",
    "path": "/api/users",
    "method": "POST"
  }
}
```

**HTTP Status:** `400 Bad Request`

---

### Unauthorized (401)

Missing or invalid authentication token.

```json
{
  "success": false,
  "error": {
    "code": "AUTH_TOKEN_MISSING",
    "message": "Authentication token is missing"
  },
  "metadata": {
    "timestamp": "2024-01-01T12:00:00.000Z",
    "path": "/api/users",
    "method": "GET"
  }
}
```

**HTTP Status:** `401 Unauthorized`

---

### Forbidden (403)

User doesn't have permission to access the resource.

```json
{
  "success": false,
  "error": {
    "code": "AUTH_FORBIDDEN",
    "message": "Access forbidden"
  },
  "metadata": {
    "timestamp": "2024-01-01T12:00:00.000Z",
    "path": "/api/admin/users",
    "method": "GET"
  }
}
```

**HTTP Status:** `403 Forbidden`

---

### Not Found (404)

Resource not found.

```json
{
  "success": false,
  "error": {
    "code": "USER_NOT_FOUND",
    "message": "User not found"
  },
  "metadata": {
    "timestamp": "2024-01-01T12:00:00.000Z",
    "path": "/api/users/123",
    "method": "GET"
  }
}
```

**HTTP Status:** `404 Not Found`

---

### Conflict (409)

Resource conflict (e.g., duplicate entry).

```json
{
  "success": false,
  "error": {
    "code": "USER_ALREADY_EXISTS",
    "message": "User already exists with this email"
  },
  "metadata": {
    "timestamp": "2024-01-01T12:00:00.000Z",
    "path": "/api/auth/register",
    "method": "POST"
  }
}
```

**HTTP Status:** `409 Conflict`

---

### Unprocessable Entity (422)

Request is well-formed but contains semantic errors.

```json
{
  "success": false,
  "error": {
    "code": "VALIDATION_ERROR",
    "message": "Validation failed",
    "details": [
      {
        "field": "password",
        "message": "Password must be at least 8 characters long",
        "constraint": "minLength",
        "value": 5
      }
    ]
  },
  "metadata": {
    "timestamp": "2024-01-01T12:00:00.000Z",
    "path": "/api/auth/register",
    "method": "POST"
  }
}
```

**HTTP Status:** `422 Unprocessable Entity`

---

### Too Many Requests (429)

Rate limit exceeded.

```json
{
  "success": false,
  "error": {
    "code": "RATE_LIMIT_EXCEEDED",
    "message": "Too many login attempts. Please try again after 15 minutes.",
    "details": [
      {
        "retryAfter": 900
      }
    ]
  },
  "metadata": {
    "timestamp": "2024-01-01T12:00:00.000Z",
    "path": "/api/auth/login",
    "method": "POST"
  }
}
```

**HTTP Status:** `429 Too Many Requests`

---

### Internal Server Error (500)

Unexpected server error.

```json
{
  "success": false,
  "error": {
    "code": "SERVER_ERROR",
    "message": "An unexpected error occurred"
  },
  "metadata": {
    "timestamp": "2024-01-01T12:00:00.000Z",
    "path": "/api/users",
    "method": "GET"
  }
}
```

**HTTP Status:** `500 Internal Server Error`

---

## HTTP Status Codes

| Status Code | Description | When to Use |
|-------------|-------------|-------------|
| **200** | OK | Successful GET, PUT, PATCH requests |
| **201** | Created | Successful POST request that creates a resource |
| **204** | No Content | Successful DELETE request |
| **400** | Bad Request | Invalid request parameters |
| **401** | Unauthorized | Missing or invalid authentication |
| **403** | Forbidden | Insufficient permissions |
| **404** | Not Found | Resource not found |
| **409** | Conflict | Resource conflict (duplicate) |
| **422** | Unprocessable Entity | Validation errors |
| **429** | Too Many Requests | Rate limit exceeded |
| **500** | Internal Server Error | Unexpected server error |
| **503** | Service Unavailable | Service temporarily unavailable |

---

## Error Codes

### Authentication Errors (AUTH_*)

| Code | Description | HTTP Status |
|------|-------------|-------------|
| `AUTH_INVALID_CREDENTIALS` | Invalid email or password | 401 |
| `AUTH_TOKEN_MISSING` | No authentication token provided | 401 |
| `AUTH_TOKEN_INVALID` | Invalid authentication token | 401 |
| `AUTH_TOKEN_EXPIRED` | Token has expired | 401 |
| `AUTH_UNAUTHORIZED` | Unauthorized access | 401 |
| `AUTH_FORBIDDEN` | Access forbidden | 403 |

### User Errors (USER_*)

| Code | Description | HTTP Status |
|------|-------------|-------------|
| `USER_NOT_FOUND` | User not found | 404 |
| `USER_ALREADY_EXISTS` | User already exists | 409 |
| `USER_INVALID_ID` | Invalid user ID | 400 |
| `USER_UPDATE_FAILED` | Failed to update user | 500 |
| `USER_DELETE_FAILED` | Failed to delete user | 500 |

### Validation Errors (VALIDATION_*)

| Code | Description | HTTP Status |
|------|-------------|-------------|
| `VALIDATION_ERROR` | Generic validation error | 422 |
| `VALIDATION_REQUIRED_FIELD` | Required field missing | 400 |
| `VALIDATION_INVALID_EMAIL` | Invalid email format | 400 |
| `VALIDATION_INVALID_PASSWORD` | Invalid password format | 400 |
| `VALIDATION_PASSWORD_TOO_SHORT` | Password too short | 400 |
| `VALIDATION_INVALID_FORMAT` | Invalid format | 400 |

### Database Errors (DB_*)

| Code | Description | HTTP Status |
|------|-------------|-------------|
| `DB_CONNECTION_ERROR` | Database connection failed | 503 |
| `DB_QUERY_ERROR` | Database query failed | 500 |
| `DB_TRANSACTION_ERROR` | Database transaction failed | 500 |
| `DB_CONSTRAINT_VIOLATION` | Database constraint violated | 409 |

### Server Errors (SERVER_*)

| Code | Description | HTTP Status |
|------|-------------|-------------|
| `SERVER_ERROR` | Internal server error | 500 |
| `SERVER_NOT_IMPLEMENTED` | Not implemented | 501 |
| `SERVER_SERVICE_UNAVAILABLE` | Service unavailable | 503 |

### Resource Errors (RESOURCE_*)

| Code | Description | HTTP Status |
|------|-------------|-------------|
| `RESOURCE_NOT_FOUND` | Generic resource not found | 404 |
| `RESOURCE_CONFLICT` | Resource conflict | 409 |

### Rate Limit Errors (RATE_LIMIT_*)

| Code | Description | HTTP Status |
|------|-------------|-------------|
| `RATE_LIMIT_EXCEEDED` | Rate limit exceeded | 429 |

---

## Examples

### Example 1: Successful User Registration

**Request:**
```http
POST /api/auth/register
Content-Type: application/json

{
  "email": "john@example.com",
  "name": "John Doe",
  "password": "SecurePass123"
}
```

**Response:**
```http
HTTP/1.1 201 Created
Content-Type: application/json

{
  "success": true,
  "data": {
    "user": {
      "id": "123e4567-e89b-12d3-a456-426614174000",
      "email": "john@example.com",
      "name": "John Doe"
    },
    "token": "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9..."
  },
  "message": "User registered successfully",
  "metadata": {
    "timestamp": "2024-01-01T12:00:00.000Z"
  }
}
```

---

### Example 2: Failed Login (Invalid Credentials)

**Request:**
```http
POST /api/auth/login
Content-Type: application/json

{
  "email": "john@example.com",
  "password": "WrongPassword"
}
```

**Response:**
```http
HTTP/1.1 401 Unauthorized
Content-Type: application/json

{
  "success": false,
  "error": {
    "code": "AUTH_INVALID_CREDENTIALS",
    "message": "Invalid email or password"
  },
  "metadata": {
    "timestamp": "2024-01-01T12:00:00.000Z",
    "path": "/api/auth/login",
    "method": "POST"
  }
}
```

---

### Example 3: Get All Users (Paginated)

**Request:**
```http
GET /api/users?page=1&limit=10
Authorization: Bearer eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...
```

**Response:**
```http
HTTP/1.1 200 OK
Content-Type: application/json

{
  "success": true,
  "data": [
    {
      "id": "1",
      "name": "John Doe",
      "email": "john@example.com"
    },
    {
      "id": "2",
      "name": "Jane Smith",
      "email": "jane@example.com"
    }
  ],
  "pagination": {
    "page": 1,
    "limit": 10,
    "total": 50,
    "totalPages": 5,
    "hasNextPage": true,
    "hasPreviousPage": false
  },
  "message": "Users retrieved successfully",
  "metadata": {
    "timestamp": "2024-01-01T12:00:00.000Z"
  }
}
```

---

### Example 4: Validation Error

**Request:**
```http
POST /api/auth/register
Content-Type: application/json

{
  "email": "invalid-email",
  "name": "",
  "password": "123"
}
```

**Response:**
```http
HTTP/1.1 422 Unprocessable Entity
Content-Type: application/json

{
  "success": false,
  "error": {
    "code": "VALIDATION_ERROR",
    "message": "Validation failed",
    "details": [
      {
        "field": "email",
        "message": "Invalid email format"
      },
      {
        "field": "name",
        "message": "name is required"
      },
      {
        "field": "password",
        "message": "Password must be at least 8 characters long"
      }
    ]
  },
  "metadata": {
    "timestamp": "2024-01-01T12:00:00.000Z",
    "path": "/api/auth/register",
    "method": "POST"
  }
}
```

---

### Example 5: Rate Limit Exceeded

**Request:**
```http
POST /api/auth/login
Content-Type: application/json

{
  "email": "john@example.com",
  "password": "password123"
}
```

**Response:**
```http
HTTP/1.1 429 Too Many Requests
Content-Type: application/json

{
  "success": false,
  "error": {
    "code": "RATE_LIMIT_EXCEEDED",
    "message": "Too many login attempts. Please try again after 15 minutes.",
    "details": [
      {
        "retryAfter": 900
      }
    ]
  },
  "metadata": {
    "timestamp": "2024-01-01T12:00:00.000Z",
    "path": "/api/auth/login",
    "method": "POST"
  }
}
```

---

## Best Practices

### For API Developers

1. **Always use response utilities:**
   ```typescript
   // ✅ Good
   return sendSuccess(res, data, "Operation successful");
   
   // ❌ Bad
   return res.json({ data });
   ```

2. **Throw custom errors:**
   ```typescript
   // ✅ Good
   throw new UserNotFoundError("User not found");
   
   // ❌ Bad
   throw new Error("User not found");
   ```

3. **Include meaningful messages:**
   ```typescript
   // ✅ Good
   return sendSuccess(res, user, "User retrieved successfully");
   
   // ❌ Bad
   return sendSuccess(res, user);
   ```

4. **Provide detailed validation errors:**
   ```typescript
   // ✅ Good
   throw new ValidationError("Validation failed", [
     { field: "email", message: "Invalid format" },
     { field: "password", message: "Too short" }
   ]);
   
   // ❌ Bad
   throw new Error("Validation failed");
   ```

5. **Use appropriate HTTP status codes:**
   - Use 201 for resource creation
   - Use 204 for successful deletion
   - Use 404 for not found
   - Use 422 for validation errors

6. **Don't expose sensitive information:**
   ```typescript
   // ✅ Good
   throw new AuthenticationError("Invalid email or password");
   
   // ❌ Bad
   throw new Error("User not found in database");
   ```

### For API Consumers

1. **Always check the `success` field:**
   ```typescript
   if (response.success) {
     // Handle success
     const data = response.data;
   } else {
     // Handle error
     const error = response.error;
   }
   ```

2. **Use error codes for programmatic handling:**
   ```typescript
   if (error.code === 'AUTH_TOKEN_EXPIRED') {
     // Refresh token
   } else if (error.code === 'AUTH_TOKEN_INVALID') {
     // Redirect to login
   }
   ```

3. **Display error messages to users:**
   ```typescript
   toast.error(response.error.message);
   ```

4. **Handle validation errors per field:**
   ```typescript
   if (error.code === 'VALIDATION_ERROR' && error.details) {
     error.details.forEach(detail => {
       setFieldError(detail.field, detail.message);
     });
   }
   ```

5. **Respect rate limits:**
   ```typescript
   if (error.code === 'RATE_LIMIT_EXCEEDED') {
     const retryAfter = error.details[0]?.retryAfter;
     // Wait before retrying
   }
   ```

---

## Changelog

### Version 1.0.0 (2024-01-01)
- Initial API response standards documentation
- Defined success and error response structures
- Added HTTP status codes and error codes
- Included examples and best practices

---

## Related Documentation

- [README](../README.md) — setup and overview
- [CLAUDE.md](../CLAUDE.md) — architecture and code standards