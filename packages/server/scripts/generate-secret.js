#!/usr/bin/env node

/**
 * Generate a secure secret key for JWT authentication
 */

const crypto = require('crypto');

console.log('=== Secure Secret Key Generator ===\n');

// Generate multiple formats for flexibility
console.log('Option 1 - Hexadecimal (128 characters):');
const hexSecret = crypto.randomBytes(64).toString('hex');
console.log(hexSecret);

console.log('\nOption 2 - Base64 (88 characters):');
const base64Secret = crypto.randomBytes(64).toString('base64');
console.log(base64Secret);

console.log('\nOption 3 - Base64 URL-safe (88 characters):');
const base64UrlSecret = crypto.randomBytes(64).toString('base64url');
console.log(base64UrlSecret);

console.log('\n=== Recommended Usage ===');
console.log('\nAdd to your .env file:');
console.log(`UNBLU_JWT_SECRET=${hexSecret}`);

console.log('\nOr use the shorter Base64 version:');
console.log(`UNBLU_JWT_SECRET=${base64Secret}`);

console.log('\n⚠️  Keep this secret secure and never commit it to version control!');
