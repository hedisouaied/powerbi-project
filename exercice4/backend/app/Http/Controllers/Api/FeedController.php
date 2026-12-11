<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Support\MissionData;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;

/**
 * The dashboard's data: the 31 tables as columnar feeds (same columns and format as the Power BI feed measures).
 */
class FeedController extends Controller
{
    public function index(Request $request): JsonResponse
    {
        return response()->json([
            'version' => MissionData::version(),
            'reference_date' => config('mission_control.reference_date'),
            'editable' => array_keys(array_filter(MissionData::tables(), fn (array $t): bool => $t['editable'])),
            'feeds' => MissionData::feeds(),
            'comment_authors' => (object) $this->commentAuthors((int) $request->user()->id),
        ]);
    }

    /**
     * The accounts behind the comments written in the web application. Kept out of the feeds, which stay identical to
     * Power BI and are cached for every user.
     *
     * @return array<string, array{name: string, mine: bool}>
     */
    private function commentAuthors(int $userId): array
    {
        return DB::table('collaboration_comments')
            ->join('users', 'users.id', '=', 'collaboration_comments.author_user_id')
            ->get(['comment_id', 'users.id', 'users.name'])
            ->mapWithKeys(fn (object $r): array => [$r->comment_id => ['name' => $r->name, 'mine' => (int) $r->id === $userId]])
            ->all();
    }
}
