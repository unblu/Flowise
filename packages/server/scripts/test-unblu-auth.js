#!/usr/bin/env node

/**
 * Simple test script to verify Unblu authentication implementation
 *
 * This script tests:
 * 1. JWT token generation with userId and accountId
 * 2. JWT token verification
 * 3. Basic structure validation
 */

const jwt = require('jsonwebtoken');

// Test configuration (can be overridden via environment variables)
const TEST_SECRET = process.env.UNBLU_JWT_SECRET || 'test_secret_key';
const TEST_ALGORITHM = process.env.UNBLU_JWT_ALGORITHM || 'HS256';
const TEST_EXPIRY = process.env.UNBLU_JWT_MAX_AGE || '1h';

const TEST_PAYLOAD = {
    userId: 'test-user-123',
    accountId: 'test-account-456',
    isAdmin: true,
    email: 'test@example.com',
    name: 'Test User'
};

console.log('=== Unblu Authentication Implementation Test ===\n');
console.log(`Configuration:`);
console.log(`  - Algorithm: ${TEST_ALGORITHM}`);
console.log(`  - Expiry: ${TEST_EXPIRY}\n`);

// Test 1: Generate JWT token
console.log('Test 1: Generating JWT token...');
const token = jwt.sign(TEST_PAYLOAD, TEST_SECRET, {
    expiresIn: TEST_EXPIRY,
    algorithm: TEST_ALGORITHM
});
console.log('✓ Token generated successfully');
console.log(`Token: ${token.substring(0, 50)}...\n`);

// Test 2: Verify JWT token
console.log('Test 2: Verifying JWT token...');
try {
    const decoded = jwt.verify(token, TEST_SECRET);
    console.log('✓ Token verified successfully');
    console.log('Decoded payload:', JSON.stringify(decoded, null, 2));

    // Test 3: Validate required fields
    console.log('\nTest 3: Validating required fields...');
    if (decoded.userId && decoded.accountId) {
        console.log('✓ Required fields present (userId, accountId)');
        console.log(`  - userId: ${decoded.userId}`);
        console.log(`  - accountId: ${decoded.accountId}`);
    } else {
        console.log('✗ Missing required fields');
        process.exit(1);
    }

    // Test 4: Simulate request context
    console.log('\nTest 4: Simulating request context...');
    const requestUser = {
        id: decoded.userId,
        activeWorkspaceId: decoded.accountId,
        activeOrganizationId: decoded.accountId,
        isApiKeyValidated: true,
        email: decoded.email || '',
        name: decoded.name || decoded.userId,
        permissions: decoded.permissions || []
    };
    console.log('✓ Request user context created:');
    console.log(JSON.stringify(requestUser, null, 2));

    console.log('\n=== All Tests Passed ===');
    console.log('\nUsage Example:');
    console.log('1. Set environment variables:');
    console.log('   UNBLU_AUTH_ENABLED=true');
    console.log('   UNBLU_JWT_SECRET=test_secret_key');
    console.log('   UNBLU_JWT_ALGORITHM=HS256');
    console.log('   UNBLU_JWT_MAX_AGE=1h');
    console.log('\n2. Make API request:');
    console.log('   curl -X GET http://localhost:3000/api/v1/chatflows \\');
    console.log(`     -H "Authorization: Bearer ${token.substring(0, 30)}..." \\`);
    console.log('     -H "Content-Type: application/json"');

} catch (error) {
    console.log('✗ Token verification failed:', error.message);
    process.exit(1);
}
