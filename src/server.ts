import 'dotenv/config';
import app from './index';

const port = Number(process.env.PORT ?? 3000);
app.listen(port, () => {
  console.log(`Sports webhook receiver listening on port ${port}`);
});
