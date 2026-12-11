process.env.NODE_ENV = 'test';
process.env.MONGODB_URI = 'mongodb://127.0.0.1:27017/eventora_test';
process.env.JWT_SECRET = 'test-only-secret-unique-to-the-test-run-123456';
process.env.WEB_URL = 'http://127.0.0.1:5173';
process.env.UPLOAD_DIRECTORY = `.local/test-uploads-${process.pid}`;
