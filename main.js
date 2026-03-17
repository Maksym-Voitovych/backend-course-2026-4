const http = require("http");
const fs = require("fs/promises");
const path = require("path");
const { program } = require("commander");
const { XMLBuilder } = require("fast-xml-parser");

program
  .requiredOption("-i, --input <path>", "path to input JSON file")
  .requiredOption("--host <host>", "server host")
  .requiredOption("--port <port>", "server port");

program.parse();

const options = program.opts();
const inputPath = path.resolve(options.input);
const host = options.host;
const port = Number(options.port);

async function readJsonFile(filePath) {
  try {
    const content = await fs.readFile(filePath, "utf-8");
    return JSON.parse(content);
  } catch (error) {
    if (error.code === "ENOENT") {
      console.error("Cannot find input file");
      process.exit(1);
    }

    console.error("Error:", error.message);
    process.exit(1);
  }
}

function isTrue(value) {
  return value === "true";
}

function processCars(data, query) {
  const showCylinders = isTrue(query.cylinders);
  const maxMpg = query.max_mpg ? Number(query.max_mpg) : null;

  let result = [...data];

  if (maxMpg !== null && !Number.isNaN(maxMpg)) {
    result = result.filter((car) => Number(car.mpg) < maxMpg);
  }

  return {
    cars: {
      car: result.map((car) => {
        const carData = {
          model: car.model,
          mpg: car.mpg
        };

        if (showCylinders) {
          return {
            model: car.model,
            cyl: car.cyl,
            mpg: car.mpg
          };
        }

        return carData;
      })
    }
  };
}

const builder = new XMLBuilder({
  format: true,
  ignoreAttributes: false
});

const server = http.createServer(async (req, res) => {
  try {
    const url = new URL(req.url, `http://${host}:${port}`);
    const query = Object.fromEntries(url.searchParams.entries());

    const jsonData = await readJsonFile(inputPath);
    const processedData = processCars(jsonData, query);
    const xml = builder.build(processedData);

    await fs.writeFile("output.xml", xml, "utf-8");

    res.writeHead(200, {
      "Content-Type": "application/xml; charset=utf-8"
    });
    res.end(xml);
  } catch (error) {
    res.writeHead(500, {
      "Content-Type": "text/plain; charset=utf-8"
    });
    res.end("Internal Server Error");
  }
});

// Запуск сервера
server.listen(port, host, () => {
  console.log(`Server is running at http://${host}:${port}/`);
});