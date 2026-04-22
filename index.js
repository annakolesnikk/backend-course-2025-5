const { program } = require('commander');
const http = require('node:http');
const fs = require('node:fs/promises');
const path = require('node:path');
const superagent = require('superagent');

program
  .requiredOption('-h, --host <host>', 'адреса сервера')
  .requiredOption('-p, --port <port>', 'порт сервера')
  .requiredOption('-c, --cache <path>', 'шлях до директорії з кешем');


program.parse(process.argv);
const options = program.opts();

async function ensureCacheDir() {
  try {
    await fs.access(options.cache);
  } catch (error) {
    await fs.mkdir(options.cache, { recursive: true });
    console.log(`Директорію кешу створено за шляхом: ${options.cache}`);
  }
}

const server = http.createServer(async (req, res) => {
  const statusCode = req.url.slice(1);
  const filePath = path.join(options.cache, `${statusCode}.jpg`);

  if (!/^\d+$/.test(statusCode)) {
    res.writeHead(400, { 'Content-Type': 'text/plain' });
    return res.end('Invalid status code format');
  }

  try {
    switch (req.method) {
     case 'GET':
  try {
    const data = await fs.readFile(filePath);
    res.writeHead(200, { 'Content-Type': 'image/jpeg' });
    res.end(data);
  } catch (err) {
    try {
      console.log(`Кеш порожній. Запитую картинку з http.cat для коду: ${statusCode}`);
      const response = await superagent.get(`https://http.cat/${statusCode}`);
      const imageBuffer = response.body;
      await fs.writeFile(filePath, imageBuffer);
      res.writeHead(200, { 'Content-Type': 'image/jpeg' });
      res.end(imageBuffer);
    } catch (fetchErr) {
      res.writeHead(404, { 'Content-Type': 'text/plain' });
      res.end('Not Found');
    }
  }
  break;

      case 'PUT':
        let body = [];
        req.on('data', (chunk) => body.push(chunk));
        req.on('end', async () => {
          try {
            const buffer = Buffer.concat(body);
            await fs.writeFile(filePath, buffer);
            res.writeHead(201, { 'Content-Type': 'text/plain' });
            res.end('Created');
          } catch (writeErr) {
            res.writeHead(500);
            res.end('Error writing file');
          }
        });
        break;

      case 'DELETE':
        try {
          await fs.unlink(filePath);
          res.writeHead(200, { 'Content-Type': 'text/plain' });
          res.end('Deleted');
        } catch (err) {
          res.writeHead(404, { 'Content-Type': 'text/plain' });
          res.end('Not Found');
        }
        break;

      default:
        res.writeHead(405, { 'Content-Type': 'text/plain' });
        res.end('Method Not Allowed');
    }
  } catch (error) {
    res.writeHead(500);
    res.end('Internal Server Error');
  }
});

async function start() {
  try {
    await ensureCacheDir();
    server.listen(options.port, options.host, () => {
      console.log(`Сервер працює за адресою http://${options.host}:${options.port}`);
      console.log(`Папка кешу: ${path.resolve(options.cache)}`);
    });
  } catch (err) {
    console.error('Помилка при запуску сервера:', err.message);
    process.exit(1);
  }
}

start();