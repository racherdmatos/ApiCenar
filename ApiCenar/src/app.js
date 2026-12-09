const express = require('express');
const cors = require('cors');
const swaggerUi = require('swagger-ui-express');
const spec = require('./docs/swagger');
const routes = require('./routes');
const { serveImage } = require('./utils/images');
const { notFound, errorHandler } = require('./middlewares/errors');

const app = express();
app.set('trust proxy', 1);
app.use(cors());
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

app.get('/', (req, res) => res.redirect('/api-docs'));
app.get('/health', (req, res) => res.json({ status: 'ok' }));
app.get('/images/:id', serveImage);
app.use('/api-docs', swaggerUi.serve, swaggerUi.setup(spec, { swaggerOptions: { persistAuthorization: true } }));
app.use('/api', routes);
app.use(notFound);
app.use(errorHandler);

module.exports = app;
