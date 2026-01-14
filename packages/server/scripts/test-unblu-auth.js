#!/usr/bin/env node

/**
 * Simple test script to verify Unblu authentication implementation
 *
 * This script tests:
 * 1. JWT token generation with unbluAccountId (and optional userId)
 * 2. JWT token decoding (without signature verification by default)
 * 3. JWT token verification (when UNBLU_JWT_VERIFY_SIGNATURE=true)
 * 4. Basic structure validation
 */

const jwt = require('jsonwebtoken');

// Test configuration (can be overridden via environment variables)
const TEST_SECRET = process.env.UNBLU_JWT_SECRET || 'test_secret_key';
const TEST_ALGORITHM = process.env.UNBLU_JWT_ALGORITHM || 'HS256';
const TEST_EXPIRY = process.env.UNBLU_JWT_MAX_AGE || '1h';
const VERIFY_SIGNATURE = process.env.UNBLU_JWT_VERIFY_SIGNATURE === 'true';

// New payload structure with unbluAccountId (userId is optional)
const TEST_PAYLOAD = {
    unbluAccountId: 'wZvcAnbBSpOps9oteH-Oxw',
    // userId is optional - if not provided, unbluAccountId will be used as fallback
    isAdmin: true,
    email: 'test@example.com',
    name: 'Test User'
};

console.log('=== Unblu Authentication Implementation Test ===\n');
console.log(`Configuration:`);
console.log(`  - Algorithm: ${TEST_ALGORITHM}`);
console.log(`  - Expiry: ${TEST_EXPIRY}`);
console.log(`  - Signature Verification: ${VERIFY_SIGNATURE ? 'ENABLED' : 'DISABLED (default)'}\n`);

// Test 1: Generate JWT token
console.log('Test 1: Generating JWT token...');
const token = jwt.sign(TEST_PAYLOAD, TEST_SECRET, {
    expiresIn: TEST_EXPIRY,
    algorithm: TEST_ALGORITHM
});
console.log('✓ Token generated successfully');
console.log(`Token: ${token.substring(0, 50)}...\n`);

// Test 2: Decode JWT token (without verification - default behavior)
console.log('Test 2: Decoding JWT token (without signature verification)...');
try {
    const decodedWithoutVerify = jwt.decode(token);
    console.log('✓ Token decoded successfully');
    console.log('Decoded payload:', JSON.stringify(decodedWithoutVerify, null, 2));

    // Test 3: Verify JWT token (only if signature verification is enabled)
    if (VERIFY_SIGNATURE) {
        console.log('\nTest 3: Verifying JWT signature...');
        const decoded = jwt.verify(token, TEST_SECRET, { algorithms: [TEST_ALGORITHM] });
        console.log('✓ Token signature verified successfully');
    } else {
        console.log('\nTest 3: Skipping signature verification (UNBLU_JWT_VERIFY_SIGNATURE=false)');
    }

    // Test 4: Validate required fields (unbluAccountId is required, userId is optional)
    console.log('\nTest 4: Validating required fields...');
    const decoded = decodedWithoutVerify;
    if (decoded.unbluAccountId) {
        console.log('✓ Required field present (unbluAccountId)');
        console.log(`  - unbluAccountId: ${decoded.unbluAccountId}`);
        // userId is optional - falls back to unbluAccountId
        const userId = decoded.userId || decoded.unbluAccountId;
        console.log(`  - userId: ${userId} ${!decoded.userId ? '(fallback to unbluAccountId)' : ''}`);
    } else {
        console.log('✗ Missing required field: unbluAccountId');
        process.exit(1);
    }

    // Test 5: Simulate request context
    console.log('\nTest 5: Simulating request context...');
    const userId = decoded.userId || decoded.unbluAccountId;
    const requestUser = {
        id: userId,
        activeWorkspaceId: decoded.unbluAccountId,
        activeOrganizationId: decoded.unbluAccountId,
        isApiKeyValidated: true,
        email: decoded.email || '',
        name: decoded.name || userId,
        permissions: decoded.permissions || []
    };
    console.log('✓ Request user context created:');
    console.log(JSON.stringify(requestUser, null, 2));

    // Test 6: Test with real Unblu token format (from issue example)
    console.log('\nTest 6: Testing with real Unblu token format...');
    const unbluExampleToken = 'eyJhbGciOiJSUzI1NiJ9.eyJleHAiOjE3NjUyNzg5NDcsInVuYmx1QWNjb3VudElkIjoid1p2Y0FuYkJTcE9wczlvdGVILU94dyIsImlhdCI6MTc2NTE5MjU0N30.KQXsdozOEkXoqGxy3y6B8rFsxG4hPAS6fLxT7Rzc2uulMtuhyFpLAiqFlgX1wGi4FRrOsVxjh1pMgUS-_i2RwuFMQOjvcT36zpE6lUw7T64dqOycgHTRNQ2Jj0yMoQaBI3Km2pgKlbrTkS9YimwO5wWYK65bUjrUsnEe-YaL7059U2sFq3fA2ay0zsJuX9akyeVnajl7rni5eHNDpAEWkzx9i64eukwB11ZcmgEYm_c3mzVqZkVRjnQYE5LqZaBIX-27EZRqI3RKKq6f_7Ju8ke1LbiaclPVRmcDTdHxSp_senbimx5fbt97u_AXSr3m754uTMiV4A_8d70EkKx1tA';
    const unbluDecoded = jwt.decode(unbluExampleToken);
    if (unbluDecoded && unbluDecoded.unbluAccountId) {
        console.log('✓ Real Unblu token decoded successfully');
        console.log(`  - unbluAccountId: ${unbluDecoded.unbluAccountId}`);
        console.log(`  - exp: ${unbluDecoded.exp} (${new Date(unbluDecoded.exp * 1000).toISOString()})`);
        console.log(`  - iat: ${unbluDecoded.iat} (${new Date(unbluDecoded.iat * 1000).toISOString()})`);
    } else {
        console.log('✗ Failed to decode real Unblu token');
        process.exit(1);
    }

    console.log('\n=== All Tests Passed ===');
    console.log('\nUsage Example:');
    console.log('1. Set environment variables:');
    console.log('   UNBLU_AUTH_ENABLED=true');
    console.log('   # Signature verification is OFF by default (only decodes payload)');
    console.log('   # To enable signature verification:');
    console.log('   # UNBLU_JWT_VERIFY_SIGNATURE=true');
    console.log('   # UNBLU_JWT_SECRET=your_public_key_or_secret');
    console.log('   # UNBLU_JWT_ALGORITHM=RS256');
    console.log('\n2. Make API request:');
    console.log('   curl -X GET http://localhost:3000/api/v1/chatflows \\');
    console.log(`     -H "Authorization: Bearer ${token.substring(0, 30)}..." \\`);
    console.log('     -H "Content-Type: application/json"');

} catch (error) {
    console.log('✗ Token processing failed:', error.message);
    process.exit(1);
}
