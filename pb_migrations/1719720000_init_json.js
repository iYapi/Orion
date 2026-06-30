migrate((app) => {
  // Read pb_schema.json from container
  const paths = [
    "/pb_migrations/pb_schema.json",
    "./pb_migrations/pb_schema.json",
    __hooks + "/../pb_migrations/pb_schema.json"
  ];

  let rawJson = "";
  let schemaFile = "";
  for (let i = 0; i < paths.length; i++) {
    try {
      rawJson = $os.readFile(paths[i]);
      schemaFile = paths[i];
      break;
    } catch (e) { }
  }

  try {
    if (!rawJson) {
      throw new Error("pb_schema.json not found in paths: " + JSON.stringify(paths));
    }

    // Parse JSON to Array
    const collections = JSON.parse(toString(rawJson));

    // Import schema into PocketBase via app
    app.importCollections(collections, false);
    console.log("✅ Successfully initialized collections from " + schemaFile);

    // Initialize field categories seed data
    const names = ["tool", "hardware", "shot"];
    const collection = app.findCollectionByNameOrId("field");

    for (let i = 0; i < names.length; i++) {
      const name = names[i];
      try {
        const existing = app.findFirstRecordByFilter("field", "name = {:name}", { name: name });
        if (existing) {
          console.log(`ℹ️ Field "${name}" already exists, skipping seed.`);
          continue;
        }
      } catch (e) {
        // Record not found, proceed to create
      }

      const record = new Record(collection);
      record.set("name", name);
      app.save(record);
      console.log(`✅ Seeded field "${name}"`);
    }

  } catch (err) {
    console.error("❌ Failed to read, import pb_schema.json, or seed:", err);
    throw err;
  }

  return null;
}, (app) => {
  return null;
});