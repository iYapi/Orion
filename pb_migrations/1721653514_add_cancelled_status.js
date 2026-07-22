migrate((app) => {
  const collection = app.findCollectionByNameOrId("tickets");
  const field = collection.fields.getByName("status");
  
  if (field) {
    if (!field.values) {
      field.values = [];
    }
    if (!field.values.includes("cancelled")) {
      field.values.push("cancelled");
    }
    app.save(collection);
  }
}, (app) => {
  const collection = app.findCollectionByNameOrId("tickets");
  const field = collection.fields.getByName("status");
  
  if (field && field.values) {
    field.values = field.values.filter(v => v !== "cancelled");
    app.save(collection);
  }
});
