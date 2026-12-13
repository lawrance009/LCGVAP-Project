const jwt = require('jsonwebtoken');
const { derivedSecret } = require('./jwtUtils');

const FILE_ACCESS_TTL_SECONDS = 300; // 5 minutes

// Never the login secret itself: a file link must not work as a login token.
const getSecret = () => process.env.FILE_ACCESS_SECRET || derivedSecret('JWT_ACCESS_SECRET', 'file_access');

const signFileAccessToken = ({ filename, userId, role }) => {
  return jwt.sign(
    { filename, uid: userId, role, typ: 'file_access' },
    getSecret(),
    { algorithm: 'HS256', expiresIn: FILE_ACCESS_TTL_SECONDS }
  );
};

const verifyFileAccessToken = (token) => {
  const decoded = jwt.verify(token, getSecret(), { algorithms: ['HS256'] });
  if (decoded.typ !== 'file_access') throw new Error('wrong token type');
  return decoded;
};

module.exports = {
  FILE_ACCESS_TTL_SECONDS,
  signFileAccessToken,
  verifyFileAccessToken,
};
