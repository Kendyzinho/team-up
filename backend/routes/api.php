<?php

use App\Http\Controllers\Api\Admin\SectionController as AdminSectionController;
use App\Http\Controllers\Api\Admin\SubjectController as AdminSubjectController;
use App\Http\Controllers\Api\Admin\UserController as AdminUserController;
use App\Http\Controllers\Api\ApplicationController;
use App\Http\Controllers\Api\AuthController;
use App\Http\Controllers\Api\ClassmatesController;
use App\Http\Controllers\Api\CoevaluationController;
use App\Http\Controllers\Api\CurriculumController;
use App\Http\Controllers\Api\CvController;
use App\Http\Controllers\Api\DashboardController;
use App\Http\Controllers\Api\GroupController;
use App\Http\Controllers\Api\NotificationController;
use App\Http\Controllers\Api\ProfileController;
use App\Http\Controllers\Api\SectionController;
use App\Http\Controllers\Api\SubjectController;
use App\Http\Controllers\Api\Teacher\BoardController;
use App\Http\Controllers\Api\Teacher\CoevaluationController as TeacherCoevaluationController;
use App\Http\Controllers\Api\Teacher\GroupEditController;
use App\Http\Controllers\Api\Teacher\ProposalController;
use App\Http\Controllers\Api\Teacher\RosterController;
use App\Http\Controllers\Api\Teacher\SectionController as TeacherSectionController;
use Illuminate\Support\Facades\Route;

Route::post('/register', [AuthController::class, 'register']);
Route::post('/login', [AuthController::class, 'login']);

Route::get('/subjects', [SubjectController::class, 'index']);
Route::get('/subjects/{subject}', [SubjectController::class, 'show']);
Route::get('/sections/{section}', [SectionController::class, 'show']);
Route::get('/sections/{section}/groups', [GroupController::class, 'index']);
Route::get('/groups/{group}', [GroupController::class, 'show']);

Route::middleware('auth:sanctum')->group(function () {
    Route::get('/me', [AuthController::class, 'me']);
    Route::post('/logout', [AuthController::class, 'logout']);

    Route::get('/dashboard/student', [DashboardController::class, 'student'])->middleware('role:student');
    Route::get('/dashboard/admin', [DashboardController::class, 'admin'])->middleware('role:admin');

    Route::get('/my/groups', [GroupController::class, 'myGroups']);
    Route::get('/my/applications', [ApplicationController::class, 'myApplications']);
    Route::get('/my/applications/received', [ApplicationController::class, 'receivedApplications']);

    Route::post('/groups', [GroupController::class, 'store'])->middleware('role:student');
    Route::patch('/groups/{group}', [GroupController::class, 'update']);
    Route::delete('/groups/{group}', [GroupController::class, 'destroy']);
    Route::post('/groups/{group}/leave', [GroupController::class, 'leave']);
    Route::delete('/groups/{group}/members/{member}', [GroupController::class, 'removeMember']);

    Route::post('/groups/{group}/applications', [ApplicationController::class, 'store'])
        ->middleware('role:student');
    Route::get('/groups/{group}/applications', [ApplicationController::class, 'index']);
    Route::patch('/applications/{application}', [ApplicationController::class, 'update']);
    Route::delete('/applications/{application}', [ApplicationController::class, 'cancel']);

    Route::get('/skills', [ProfileController::class, 'skills']);
    Route::get('/sections/{section}/classmates', [ClassmatesController::class, 'index'])->middleware('role:student');

    Route::middleware('role:student')->prefix('my')->group(function () {
        Route::get('/curriculum', [CurriculumController::class, 'show']);
        Route::get('/profile', [ProfileController::class, 'show']);
        Route::put('/profile', [ProfileController::class, 'update']);
        Route::get('/coevaluations', [CoevaluationController::class, 'index']);

        Route::get('/cv', [CvController::class, 'show']);
        Route::get('/cv/pdf', [CvController::class, 'pdf']);
        Route::post('/cv/summary', [CvController::class, 'generateSummary']);
        Route::put('/cv/summary', [CvController::class, 'updateSummary']);
        Route::post('/cv/entries', [CvController::class, 'storeEntry']);
        Route::put('/cv/entries/{entry}', [CvController::class, 'updateEntry']);
        Route::delete('/cv/entries/{entry}', [CvController::class, 'destroyEntry']);
    });

    Route::post('/coevaluations/{round}/evaluations', [CoevaluationController::class, 'store'])->middleware('role:student');

    Route::get('/notifications', [NotificationController::class, 'index']);
    Route::patch('/notifications/read-all', [NotificationController::class, 'markAllRead']);
    Route::patch('/notifications/{notification}/read', [NotificationController::class, 'markRead']);
});

Route::middleware(['auth:sanctum', 'role:admin'])
    ->prefix('admin')
    ->group(function () {
        Route::apiResource('subjects', AdminSubjectController::class);
        Route::apiResource('sections', AdminSectionController::class);
        Route::apiResource('users', AdminUserController::class);
    });

Route::middleware(['auth:sanctum', 'role:teacher,admin'])
    ->prefix('teacher')
    ->group(function () {
        Route::get('/sections', [TeacherSectionController::class, 'index']);
        Route::get('/sections/{section}', [TeacherSectionController::class, 'show']);
        Route::get('/sections/{section}/export', [TeacherSectionController::class, 'exportCsv']);

        Route::get('/sections/{section}/coevaluations', [TeacherCoevaluationController::class, 'index']);
        Route::post('/sections/{section}/coevaluations', [TeacherCoevaluationController::class, 'store']);
        Route::get('/coevaluations/{round}', [TeacherCoevaluationController::class, 'show']);
        Route::post('/coevaluations/{round}/close', [TeacherCoevaluationController::class, 'close']);
        Route::post('/coevaluations/{round}/review', [TeacherCoevaluationController::class, 'review']);
        Route::post('/evaluations/{evaluation}/annul', [TeacherCoevaluationController::class, 'annul']);

        Route::get('/sections/{section}/roster', [RosterController::class, 'index']);
        Route::patch('/sections/{section}/mode', [RosterController::class, 'mode']);
        Route::post('/sections/{section}/proposals', [ProposalController::class, 'store']);
        Route::get('/proposals/{proposal}', [ProposalController::class, 'show']);
        Route::patch('/proposals/{proposal}/move', [ProposalController::class, 'move']);
        Route::post('/proposals/{proposal}/confirm', [ProposalController::class, 'confirm']);

        Route::get('/sections/{section}/board', [BoardController::class, 'show']);
        Route::put('/sections/{section}/board', [BoardController::class, 'save']);
        Route::post('/sections/{section}/groups', [GroupEditController::class, 'store']);
        Route::delete('/groups/{group}', [GroupEditController::class, 'destroy']);
        Route::post('/groups/{group}/members', [GroupEditController::class, 'add']);
        Route::patch('/groups/{group}/members/{user}/move', [GroupEditController::class, 'move']);
        Route::delete('/groups/{group}/members/{user}', [GroupEditController::class, 'remove']);
        Route::patch('/groups/{group}/leader', [GroupEditController::class, 'leader']);
    });
