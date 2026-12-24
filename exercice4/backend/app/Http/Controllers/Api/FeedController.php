<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\Company;
use App\Support\DemoClock;
use App\Support\DepartmentScope;
use App\Support\MissionData;
use App\Support\Tenant;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

/**
 * The dashboard's data: the 31 tables as columnar feeds (same columns and format as the Power BI feed measures).
 */
class FeedController extends Controller
{
    public function index(Request $request): JsonResponse
    {
        if (Tenant::id() === Company::DEMO_ID) {
            DemoClock::rollDaily();
        }

        $department = DepartmentScope::for($request->user());
        $feeds = MissionData::feeds();
        if ($department !== null) {
            $feeds = DepartmentScope::filterFeeds($feeds, $department);
        }

        return response()->json([
            'version' => MissionData::version(),
            'company' => ['id' => Tenant::id(), 'name' => $request->user()->company->name, 'currency' => $request->user()->company->currency, 'users' => $request->user()->company->users()->count()],
            'reference_date' => now()->toDateString(),
            'editable' => array_keys(array_filter(MissionData::tables(), fn (array $t): bool => $t['editable'])),
            'feeds' => $feeds,
            'scope' => $department === null ? null : ['department_id' => $department, 'department_name' => Tenant::table('departments')->where('department_id', $department)->value('department_name')],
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
        return Tenant::table('collaboration_comments')
            ->join('users', 'users.id', '=', 'collaboration_comments.author_user_id')
            ->get(['comment_id', 'users.id', 'users.name'])
            ->mapWithKeys(fn (object $r): array => [$r->comment_id => ['name' => $r->name, 'mine' => (int) $r->id === $userId]])
            ->all();
    }
}
