const nodemailer = require('nodemailer');

nodemailer.createTestAccount((err, account) => {
    if (err) {
        console.error('Failed to create a testing account. ' + err.message);
        return process.exit(1);
    }

    console.log('Credentials obtained, use them in your .env file:');
    console.log(`ETHEREAL_USER=${account.user}`);
    console.log(`ETHEREAL_PASS=${account.pass}`);
});