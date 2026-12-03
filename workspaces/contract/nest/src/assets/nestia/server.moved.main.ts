// The stock service on nestia, "moved".
import { bootstrap } from './shared/bootstrap';
import { AppModule } from './server/moved/app.module';

void bootstrap(AppModule);
