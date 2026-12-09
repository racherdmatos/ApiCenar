// Especificación OpenAPI 3 de ApiCenar (se expone en /api-docs)
const bearer = [{ bearerAuth: [] }];
const DESC = { 200: 'OK', 201: 'Created', 204: 'No Content', 400: 'Bad Request', 401: 'Unauthorized', 403: 'Forbidden', 404: 'Not Found', 409: 'Conflict' };
const S = { type: 'string' };
const B = { type: 'boolean' };
const N = { type: 'number' };
const I = { type: 'integer' };
const FILE = { type: 'string', format: 'binary' };
const obj = (properties, required) => ({ type: 'object', properties, ...(required ? { required } : {}) });
const json = (schema, example) => ({ required: true, content: { 'application/json': { schema, ...(example ? { example } : {}) } } });
const form = (properties, required) => ({ required: true, content: { 'multipart/form-data': { schema: obj(properties, required) } } });
const pathP = (name = 'id') => ({ name, in: 'path', required: true, schema: S });
const q = (name, schema = S, description) => ({ name, in: 'query', schema, ...(description ? { description } : {}) });
const list = (extra = []) => [q('page', { type: 'integer', default: 1 }), q('pageSize', { type: 'integer', default: 10 }), q('search'), q('sortBy'), q('sortDirection', { type: 'string', enum: ['asc', 'desc'] }), ...extra];
const statusQ = q('status', { type: 'string', enum: ['Pending', 'InProgress', 'Completed'] });

const paths = {};
function add(method, path, tag, summary, { auth = true, params = [], body, codes = [200], description } = {}) {
  const all = auth ? [...new Set([...codes, 401, 403])] : codes;
  (paths[path] = paths[path] || {})[method] = {
    tags: [tag], summary, ...(description ? { description } : {}), ...(auth ? { security: bearer } : {}),
    ...(params.length ? { parameters: params } : {}), ...(body ? { requestBody: body } : {}),
    responses: Object.fromEntries(all.map((c) => [c, { description: DESC[c] }])),
  };
}

// ---- Auth ----
const userFields = { firstName: S, lastName: S, userName: S, email: S, password: S, confirmPassword: S, phone: S };
add('post', '/api/auth/login', 'Auth', 'Login (username o email + password)', { auth: false, codes: [200, 400, 401],
  body: json(obj({ userNameOrEmail: S, password: S }, ['userNameOrEmail', 'password']), { userNameOrEmail: 'admin', password: 'Admin@12345' }) });
add('post', '/api/auth/register-client', 'Auth', 'Registrar cliente (queda inactivo)', { auth: false, codes: [201, 400, 409],
  body: form({ ...userFields, profileImage: FILE }, Object.keys({ ...userFields, profileImage: 1 })) });
add('post', '/api/auth/register-delivery', 'Auth', 'Registrar delivery (queda inactivo y libre)', { auth: false, codes: [201, 400, 409],
  body: form({ ...userFields, profileImage: FILE }, Object.keys({ ...userFields, profileImage: 1 })) });
add('post', '/api/auth/register-commerce', 'Auth', 'Registrar comercio (usuario + perfil de comercio)', { auth: false, codes: [201, 400, 409],
  body: form({ userName: S, email: S, password: S, confirmPassword: S, name: S, description: S, phone: S, openingTime: { type: 'string', example: '09:00' }, closingTime: { type: 'string', example: '22:00' }, commerceTypeId: S, logo: FILE },
    ['userName', 'email', 'password', 'confirmPassword', 'name', 'phone', 'openingTime', 'closingTime', 'commerceTypeId', 'logo']) });
add('post', '/api/auth/confirm-email', 'Auth', 'Confirmar correo con token de activación', { auth: false, codes: [200, 400, 404], body: json(obj({ token: S }, ['token'])) });
add('post', '/api/auth/forgot-password', 'Auth', 'Solicitar recuperación de contraseña', { auth: false, codes: [200, 400], body: json(obj({ userNameOrEmail: S }, ['userNameOrEmail'])) });
add('post', '/api/auth/reset-password', 'Auth', 'Restablecer contraseña con token', { auth: false, codes: [200, 400], body: json(obj({ token: S, password: S, confirmPassword: S }, ['token', 'password', 'confirmPassword'])) });

// ---- Account ----
add('get', '/api/account/me', 'Account', 'Perfil del usuario autenticado', { codes: [200] });
add('patch', '/api/account/me', 'Account', 'Actualizar perfil (según rol)', { codes: [200, 400, 409],
  description: 'Client/Delivery: firstName, lastName, phone, profileImage. Commerce: email, phone, openingTime, closingTime, logo.',
  body: form({ firstName: S, lastName: S, phone: S, profileImage: FILE, email: S, openingTime: S, closingTime: S, logo: FILE }) });

// ---- Catalog ----
add('get', '/api/commerce-types', 'Client Catalog', 'Tipos de comercio (home del cliente)', { params: list() });
add('get', '/api/commerce', 'Client Catalog', 'Comercios activos por tipo (marca favoritos)', { params: list([q('commerceTypeId')]), codes: [200, 400] });
add('get', '/api/commerce/{commerceId}/catalog', 'Client Catalog', 'Catálogo del comercio agrupado por categorías', { params: [pathP('commerceId')], codes: [200, 404] });

// ---- Orders ----
add('post', '/api/orders', 'Orders - Client', 'Crear pedido', { codes: [201, 400, 404],
  body: json(obj({ addressId: S, items: { type: 'array', items: obj({ productId: S, quantity: I }, ['productId', 'quantity']) } }, ['addressId', 'items']),
    { addressId: 'address-id', items: [{ productId: 'product-1', quantity: 2 }] }) });
add('get', '/api/orders/my-orders', 'Orders - Client', 'Mis pedidos', { params: list([statusQ]) });
add('get', '/api/orders/my-orders/{id}', 'Orders - Client', 'Detalle de mi pedido', { params: [pathP()], codes: [200, 404] });
add('get', '/api/orders/commerce', 'Orders - Commerce', 'Pedidos del comercio (más reciente primero)', { params: list([statusQ]) });
add('get', '/api/orders/commerce/{id}', 'Orders - Commerce', 'Detalle de pedido del comercio', { params: [pathP()], codes: [200, 404] });
add('patch', '/api/orders/{id}/assign-delivery', 'Orders - Commerce', 'Asignar delivery automáticamente', { params: [pathP()], codes: [200, 400, 404, 409] });
add('get', '/api/orders/delivery', 'Orders - Delivery', 'Pedidos asignados al delivery', { params: list([statusQ]) });
add('get', '/api/orders/delivery/{id}', 'Orders - Delivery', 'Detalle de pedido del delivery (dirección solo si InProgress)', { params: [pathP()], codes: [200, 404] });
add('patch', '/api/orders/{id}/complete', 'Orders - Delivery', 'Completar pedido', { params: [pathP()], codes: [200, 400, 404] });

// ---- Addresses ----
const addrBody = json(obj({ label: S, street: S, sector: S, city: S, reference: S }, ['label', 'street', 'sector', 'city', 'reference']),
  { label: 'Casa', street: 'Calle 27 #10', sector: 'Mirador Norte', city: 'Santo Domingo', reference: 'Apt 3B' });
add('get', '/api/addresses', 'Addresses', 'Mis direcciones', { params: list() });
add('get', '/api/addresses/{id}', 'Addresses', 'Dirección por id', { params: [pathP()], codes: [200, 404] });
add('post', '/api/addresses', 'Addresses', 'Crear dirección', { body: addrBody, codes: [201, 400] });
add('put', '/api/addresses/{id}', 'Addresses', 'Actualizar dirección', { params: [pathP()], body: addrBody, codes: [200, 400, 404] });
add('delete', '/api/addresses/{id}', 'Addresses', 'Eliminar dirección', { params: [pathP()], codes: [204, 404] });

// ---- Favorites ----
add('get', '/api/favorites', 'Favorites', 'Mis comercios favoritos', { params: list() });
add('post', '/api/favorites', 'Favorites', 'Agregar comercio a favoritos', { body: json(obj({ commerceId: S }, ['commerceId'])), codes: [201, 400, 404, 409] });
add('delete', '/api/favorites/{commerceId}', 'Favorites', 'Quitar comercio de favoritos', { params: [pathP('commerceId')], codes: [204, 404] });

// ---- Categories ----
const catBody = json(obj({ name: S, description: S }, ['name', 'description']), { name: 'Pizzas', description: 'Categoría de pizzas' });
add('get', '/api/categories', 'Categories', 'Mis categorías (con cantidad de productos)', { params: list() });
add('get', '/api/categories/{id}', 'Categories', 'Categoría por id', { params: [pathP()], codes: [200, 404] });
add('post', '/api/categories', 'Categories', 'Crear categoría', { body: catBody, codes: [201, 400] });
add('put', '/api/categories/{id}', 'Categories', 'Actualizar categoría', { params: [pathP()], body: catBody, codes: [200, 400, 404] });
add('delete', '/api/categories/{id}', 'Categories', 'Eliminar categoría (y sus productos)', { params: [pathP()], codes: [204, 404] });

// ---- Products ----
const prodFields = { name: S, description: S, price: N, categoryId: S, image: FILE };
add('get', '/api/products', 'Products', 'Mis productos', { params: list([q('categoryId')]) });
add('get', '/api/products/{id}', 'Products', 'Producto por id', { params: [pathP()], codes: [200, 404] });
add('post', '/api/products', 'Products', 'Crear producto (imagen opcional)', { body: form(prodFields, ['name', 'description', 'price', 'categoryId']), codes: [201, 400] });
add('put', '/api/products/{id}', 'Products', 'Actualizar producto (imagen opcional)', { params: [pathP()], body: form(prodFields, ['name', 'description', 'price', 'categoryId']), codes: [200, 400, 404] });
add('delete', '/api/products/{id}', 'Products', 'Eliminar producto', { params: [pathP()], codes: [204, 404] });

// ---- Admin ----
add('get', '/api/admin/dashboard', 'Admin Dashboard', 'Métricas del dashboard');
const adminList = list([q('isActive', B)]);
add('get', '/api/admin/users/clients', 'Admin Users', 'Listar clientes', { params: adminList });
add('get', '/api/admin/users/deliveries', 'Admin Users', 'Listar deliveries', { params: adminList });
add('get', '/api/admin/users/commerces', 'Admin Users', 'Listar comercios', { params: adminList });
add('get', '/api/admin/users/admins', 'Admin Users', 'Listar administradores', { params: adminList });
add('post', '/api/admin/users/admins', 'Admin Users', 'Crear administrador', { codes: [201, 400, 409],
  body: json(obj({ firstName: S, lastName: S, userName: S, email: S, password: S, confirmPassword: S, phone: S, cedula: S }, ['firstName', 'lastName', 'userName', 'email', 'password', 'confirmPassword', 'phone'])) });
add('put', '/api/admin/users/admins/{id}', 'Admin Users', 'Actualizar administrador', { params: [pathP()], codes: [200, 400, 404, 409],
  body: json(obj({ firstName: S, lastName: S, userName: S, email: S, phone: S, password: S, confirmPassword: S }, ['firstName', 'lastName', 'userName', 'email', 'phone'])) });
add('patch', '/api/admin/users/{id}/status', 'Admin Users', 'Activar / inactivar usuario', { params: [pathP()], codes: [200, 400, 404], body: json(obj({ isActive: B }, ['isActive'])) });

// ---- Configurations ----
add('get', '/api/configurations', 'Configurations', 'Listar configuraciones');
add('get', '/api/configurations/{key}', 'Configurations', 'Configuración por key', { params: [pathP('key')], codes: [200, 404] });
add('put', '/api/configurations/{key}', 'Configurations', 'Actualizar configuración', { params: [pathP('key')], codes: [200, 400, 404], body: json(obj({ key: S, value: S }, ['value']), { key: 'ITBIS', value: '18' }) });

// ---- Commerce Types ----
const typeFields = { name: S, description: S, icon: FILE };
add('get', '/api/admin/commerce-types', 'Commerce Types', 'Listar tipos de comercio', { params: list() });
add('get', '/api/admin/commerce-types/{id}', 'Commerce Types', 'Tipo de comercio por id', { params: [pathP()], codes: [200, 404] });
add('post', '/api/admin/commerce-types', 'Commerce Types', 'Crear tipo de comercio', { body: form(typeFields, ['name', 'icon']), codes: [201, 400, 409] });
add('put', '/api/admin/commerce-types/{id}', 'Commerce Types', 'Actualizar tipo de comercio (icono opcional)', { params: [pathP()], body: form(typeFields, ['name']), codes: [200, 400, 404, 409] });
add('delete', '/api/admin/commerce-types/{id}', 'Commerce Types', 'Eliminar tipo (hard delete en cascada)', { params: [pathP()], codes: [204, 404] });

module.exports = {
  openapi: '3.0.3',
  info: { title: 'ApiCenar', version: '1.0.0', description: 'API RESTful de pedidos de comida. Autenticación JWT Bearer. Usa "Authorize" con el token obtenido en /api/auth/login.' },
  servers: [{ url: '/' }],
  components: { securitySchemes: { bearerAuth: { type: 'http', scheme: 'bearer', bearerFormat: 'JWT' } } },
  paths,
};
