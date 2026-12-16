import { Routes } from '@angular/router';
import { LoginComponent } from './auth/login/login.component';
import { RegisterComponent } from './auth/register/register.component';
import { adminGuard } from './auth/auth.guards';
import { AdminPollListComponent } from './polls/admin-poll-list/admin-poll-list.component';
import { PollFormComponent } from './polls/poll-form/poll-form.component';

export const routes: Routes = [
  { path: 'login', component: LoginComponent },
  { path: 'register', component: RegisterComponent },
  { path: 'admin/polls', component: AdminPollListComponent, canActivate: [adminGuard] },
  { path: 'admin/polls/new', component: PollFormComponent, canActivate: [adminGuard] },
  { path: 'admin/polls/:id', component: PollFormComponent, canActivate: [adminGuard] },
  { path: '**', redirectTo: '' }
];
