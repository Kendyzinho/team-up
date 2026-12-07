<?php

namespace App\Providers;

use App\Services\Ai\AiClient;
use App\Services\Ai\FakeAiClient;
use App\Services\Ai\GeminiClient;
use Illuminate\Support\ServiceProvider;

class AppServiceProvider extends ServiceProvider
{
    /**
     * Register any application services.
     */
    public function register(): void
    {
        $this->app->bind(AiClient::class, function () {
            $key = config('services.gemini.key');

            return config('services.gemini.fake') || blank($key)
                ? $this->app->make(FakeAiClient::class)
                : new GeminiClient($key, config('services.gemini.model'));
        });
        //
    }

    /**
     * Bootstrap any application services.
     */
    public function boot(): void
    {
        //
    }
}
